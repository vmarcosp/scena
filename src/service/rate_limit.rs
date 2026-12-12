use std::{
    sync::Mutex,
    time::{Duration, Instant},
};

pub(crate) struct RateLimit {
    limit: u32,
    window: Duration,
    usage: Mutex<(Instant, u32)>,
}

impl RateLimit {
    pub(crate) fn new(limit: u32, window: Duration) -> Self {
        Self {
            limit,
            window,
            usage: Mutex::new((Instant::now(), 0)),
        }
    }

    pub(crate) fn allow(&self) -> bool {
        self.allow_at(Instant::now())
    }

    fn allow_at(&self, now: Instant) -> bool {
        let Ok(mut usage) = self.usage.lock() else {
            return false;
        };
        if now.saturating_duration_since(usage.0) >= self.window {
            *usage = (now, 0);
        }
        if usage.1 >= self.limit {
            return false;
        }
        usage.1 += 1;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn limits_bursts_and_restores_capacity() {
        let window = Duration::from_secs(1);
        let limiter = RateLimit::new(2, window);
        let now = Instant::now();
        assert!(limiter.allow_at(now));
        assert!(limiter.allow_at(now));
        assert!(!limiter.allow_at(now));
        assert!(limiter.allow_at(now + window));
    }
}
