use crate::remote::Remote;
use anyhow::Result;
use clap::{Subcommand, ValueEnum};
use reqwest::Method;
use serde::Serialize;
use serde_json::json;
use uuid::Uuid;

#[derive(Clone, ValueEnum, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum OrganizationRole {
    Owner,
    Admin,
    Member,
}

#[derive(Clone, ValueEnum, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum AutomationRole {
    Viewer,
    Commenter,
    Editor,
}

#[derive(Subcommand)]
pub(crate) enum OrganizationCommand {
    /// List organizations on this instance.
    List,
    /// Create an organization and assign its first owner.
    Create {
        name: String,
        #[arg(long)]
        owner: Uuid,
    },
    /// List current members and roles.
    Members { organization: Uuid },
    /// Add a member or change a member's role.
    SetMember {
        organization: Uuid,
        user: Uuid,
        #[arg(long, value_enum)]
        role: OrganizationRole,
    },
    /// Remove a member from an organization.
    RemoveMember { organization: Uuid, user: Uuid },
    /// Recover management of a review in this organization.
    Recover {
        organization: Uuid,
        review: Uuid,
        #[arg(long)]
        user: Uuid,
    },
}

#[derive(Subcommand)]
pub(crate) enum AutomationCommand {
    /// Issue a revocable credential for this review and role.
    Issue {
        review: Uuid,
        #[arg(long, value_enum)]
        role: AutomationRole,
        /// Credential lifetime in seconds.
        #[arg(long)]
        expires_in: u64,
    },
    /// Revoke an issued automation credential.
    Revoke { review: Uuid, credential: Uuid },
}

impl OrganizationCommand {
    pub(crate) async fn run(self, remote: &Remote) -> Result<()> {
        let (method, endpoint, input) = match self {
            Self::List => (Method::GET, "/api/organizations".to_owned(), None),
            Self::Create { name, owner } => (
                Method::POST,
                "/api/organizations".to_owned(),
                Some(json!({ "name":name, "owner_id":owner })),
            ),
            Self::Members { organization } => (
                Method::GET,
                format!("/api/organizations/{organization}/members"),
                None,
            ),
            Self::SetMember {
                organization,
                user,
                role,
            } => (
                Method::POST,
                format!("/api/organizations/{organization}/members/{user}"),
                Some(json!({ "role":role })),
            ),
            Self::RemoveMember { organization, user } => (
                Method::POST,
                format!("/api/organizations/{organization}/members/{user}"),
                Some(json!({ "role":null })),
            ),
            Self::Recover {
                organization,
                review,
                user,
            } => (
                Method::POST,
                format!("/api/organizations/{organization}/recover/{review}"),
                Some(json!({ "user_id":user })),
            ),
        };
        print_response(remote.operation(method, &endpoint, input).await?)
    }
}

impl AutomationCommand {
    pub(crate) async fn run(self, remote: &Remote) -> Result<()> {
        let (endpoint, input) = match self {
            Self::Issue {
                review,
                role,
                expires_in,
            } => (
                format!("/api/reviews/{review}/automation"),
                json!({ "role":role, "expires_in":expires_in }),
            ),
            Self::Revoke { review, credential } => (
                format!("/api/reviews/{review}/automation/{credential}/revoke"),
                json!({}),
            ),
        };
        print_response(
            remote
                .operation(Method::POST, &endpoint, Some(input))
                .await?,
        )
    }
}

fn print_response(output: String) -> Result<()> {
    if output.is_empty() {
        return Ok(());
    }
    let json: serde_json::Value = serde_json::from_str(&output)?;
    println!("{json}");
    Ok(())
}
