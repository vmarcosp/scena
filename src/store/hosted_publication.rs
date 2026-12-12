use serde::Serialize;
use sha2::{Digest, Sha256};
use sqlx::{SqliteConnection, SqlitePool};
use uuid::Uuid;

const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS hosted_publications (
    id TEXT PRIMARY KEY,
    review TEXT NOT NULL REFERENCES registrations(review),
    artifact TEXT NOT NULL,
    revision TEXT NOT NULL,
    title TEXT NOT NULL,
    withdrawn_at INTEGER,
    FOREIGN KEY (artifact, revision) REFERENCES revisions(artifact, digest)
);
CREATE UNIQUE INDEX IF NOT EXISTS hosted_active_publication
ON hosted_publications(review) WHERE withdrawn_at IS NULL;
CREATE TABLE IF NOT EXISTS hosted_public_tickets (
    digest TEXT PRIMARY KEY,
    publication TEXT NOT NULL REFERENCES hosted_publications(id),
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS hosted_public_ticket_expiry
ON hosted_public_tickets(expires_at);
CREATE INDEX IF NOT EXISTS hosted_public_ticket_owner
ON hosted_public_tickets(publication);";

pub(crate) async fn install(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    let mut tx = pool.begin().await?;
    sqlx::raw_sql(SCHEMA).execute(&mut *tx).await?;
    sqlx::query("DELETE FROM hosted_public_tickets")
        .execute(&mut *tx)
        .await?;
    tx.commit().await
}

#[derive(sqlx::FromRow)]
pub(crate) struct Publication {
    pub(crate) id: String,
    pub(crate) revision: String,
}

#[derive(Serialize)]
pub(crate) struct PublicLink {
    url: String,
    revision: String,
}

impl Publication {
    pub(crate) fn link(self, app_origin: &str) -> PublicLink {
        PublicLink {
            url: format!("{app_origin}/public/{}", self.id),
            revision: self.revision,
        }
    }
}

pub(crate) async fn current(
    conn: &mut SqliteConnection,
    review: &str,
) -> Result<Option<Publication>, sqlx::Error> {
    sqlx::query_as(
        "SELECT id, revision FROM hosted_publications
         WHERE review = ? AND withdrawn_at IS NULL",
    )
    .bind(review)
    .fetch_optional(conn)
    .await
}

// The caller authorizes Manage access and records an audit entry in this
// same write transaction.
pub(crate) async fn pin(
    conn: &mut SqliteConnection,
    review: &str,
    revision: &str,
) -> Result<Option<(Publication, bool)>, sqlx::Error> {
    if let Some(existing) = current(conn, review).await?
        && existing.revision == revision
    {
        return Ok(Some((existing, false)));
    }

    // The title describes the currently reviewed revision. Capture it before
    // an editor publishes another revision or changes the title.
    let record: Option<(String, String)> = sqlx::query_as(
        "SELECT artifact, COALESCE(title, 'Untitled artifact')
         FROM registrations WHERE review = ? AND revision = ?",
    )
    .bind(review)
    .bind(revision)
    .fetch_optional(&mut *conn)
    .await?;
    let Some((artifact, title)) = record else {
        return Ok(None);
    };

    withdraw(conn, review).await?;
    let id = Uuid::new_v4().to_string();
    sqlx::query(
        "INSERT INTO hosted_publications(id, review, artifact, revision, title)
         VALUES (?, ?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(review)
    .bind(artifact)
    .bind(revision)
    .bind(title)
    .execute(conn)
    .await?;
    Ok(Some((
        Publication {
            id,
            revision: revision.to_owned(),
        },
        true,
    )))
}

pub(crate) async fn withdraw(
    conn: &mut SqliteConnection,
    review: &str,
) -> Result<Option<String>, sqlx::Error> {
    let id: Option<String> = sqlx::query_scalar(
        "UPDATE hosted_publications SET withdrawn_at = unixepoch()
         WHERE review = ? AND withdrawn_at IS NULL RETURNING id",
    )
    .bind(review)
    .fetch_optional(&mut *conn)
    .await?;
    if let Some(id) = &id {
        sqlx::query("DELETE FROM hosted_public_tickets WHERE publication = ?")
            .bind(id)
            .execute(conn)
            .await?;
    }
    Ok(id)
}

fn digest(ticket: &str) -> String {
    format!("{:x}", Sha256::digest(ticket))
}

pub(crate) async fn issue_ticket(
    pool: &SqlitePool,
    publication: Uuid,
) -> Result<Option<(String, String)>, sqlx::Error> {
    let mut tx = pool.begin_with("BEGIN IMMEDIATE").await?;
    let publication = publication.to_string();
    let title: Option<String> = sqlx::query_scalar(
        "SELECT title FROM hosted_publications WHERE id = ? AND withdrawn_at IS NULL",
    )
    .bind(&publication)
    .fetch_optional(&mut *tx)
    .await?;
    let Some(title) = title else {
        return Ok(None);
    };
    sqlx::query("DELETE FROM hosted_public_tickets WHERE expires_at <= unixepoch()")
        .execute(&mut *tx)
        .await?;
    let ticket = Uuid::new_v4().simple().to_string();
    sqlx::query(
        "INSERT INTO hosted_public_tickets(digest, publication, expires_at)
         VALUES (?, ?, unixepoch() + 30)",
    )
    .bind(digest(&ticket))
    .bind(publication)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Some((title, ticket)))
}

pub(crate) async fn redeem_ticket(
    pool: &SqlitePool,
    publication: Uuid,
    ticket: Uuid,
) -> Result<Option<Vec<u8>>, sqlx::Error> {
    let mut tx = pool.begin_with("BEGIN IMMEDIATE").await?;
    let publication = publication.to_string();
    let consumed = sqlx::query(
        "DELETE FROM hosted_public_tickets
         WHERE digest = ? AND publication = ? AND expires_at > unixepoch()",
    )
    .bind(digest(&ticket.simple().to_string()))
    .bind(&publication)
    .execute(&mut *tx)
    .await?;
    if consumed.rows_affected() != 1 {
        return Ok(None);
    }
    let html = sqlx::query_scalar(
        "SELECT r.html FROM hosted_publications p
         JOIN revisions r ON r.artifact = p.artifact AND r.digest = p.revision
         WHERE p.id = ? AND p.withdrawn_at IS NULL",
    )
    .bind(publication)
    .fetch_optional(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(html)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn pin_survives_new_revision_and_withdrawal_blocks_outstanding_ticket() {
        let db = sqlx::sqlite::SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        sqlx::raw_sql(
            "CREATE TABLE registrations(
                 artifact TEXT PRIMARY KEY, review TEXT UNIQUE, revision TEXT, title TEXT
             );
             CREATE TABLE revisions(
                 artifact TEXT, digest TEXT, html BLOB, PRIMARY KEY (artifact, digest)
             );
             INSERT INTO registrations VALUES ('artifact', 'review', 'a', 'Approved title');
             INSERT INTO revisions VALUES ('artifact', 'a', X'41'), ('artifact', 'b', X'42');",
        )
        .execute(&db)
        .await
        .unwrap();
        install(&db).await.unwrap();

        let mut tx = db.begin_with("BEGIN IMMEDIATE").await.unwrap();
        let (public, created) = pin(&mut tx, "review", "a").await.unwrap().unwrap();
        assert!(created);
        let (same, created) = pin(&mut tx, "review", "a").await.unwrap().unwrap();
        assert_eq!(same.id, public.id);
        assert!(!created);
        tx.commit().await.unwrap();

        sqlx::query("UPDATE registrations SET revision = 'b', title = 'Internal title'")
            .execute(&db)
            .await
            .unwrap();
        let id = Uuid::parse_str(&public.id).unwrap();
        let (title, ticket) = issue_ticket(&db, id).await.unwrap().unwrap();
        assert_eq!(title, "Approved title");
        let ticket = Uuid::parse_str(&ticket).unwrap();
        let (first, second) = tokio::join!(
            redeem_ticket(&db, id, ticket),
            redeem_ticket(&db, id, ticket)
        );
        let results = [first.unwrap(), second.unwrap()];
        assert!(results.contains(&Some(b"A".to_vec())));
        assert!(results.contains(&None));

        let (_, pending) = issue_ticket(&db, id).await.unwrap().unwrap();
        let pending = Uuid::parse_str(&pending).unwrap();
        let mut tx = db.begin_with("BEGIN IMMEDIATE").await.unwrap();
        assert_eq!(withdraw(&mut tx, "review").await.unwrap(), Some(public.id));
        tx.commit().await.unwrap();
        assert!(issue_ticket(&db, id).await.unwrap().is_none());
        assert!(redeem_ticket(&db, id, pending).await.unwrap().is_none());
    }
}
