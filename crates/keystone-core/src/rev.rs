//! Hybrid logical clock revisions.
//!
//! Every synced entity carries a `Rev`. Revs sort by wall time, then counter,
//! then device id. The device id tie-break makes the order total, so two
//! devices that edit at the same millisecond still converge on one winner.

use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Rev {
    pub wall_ms: u64,
    pub counter: u32,
    pub device_id: String,
}

impl Rev {
    pub fn zero() -> Self {
        Self::default()
    }

    pub fn is_zero(&self) -> bool {
        self.wall_ms == 0 && self.counter == 0 && self.device_id.is_empty()
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Clock {
    pub node: String,
    pub wall_ms: u64,
    pub counter: u32,
}

impl Clock {
    pub fn new(node: impl Into<String>) -> Self {
        Self { node: node.into(), wall_ms: 0, counter: 0 }
    }

    /// Switch the generating node without losing observed time.
    pub fn set_node(&mut self, node: &str) {
        self.node = node.to_string();
    }

    /// Produce the next revision. Time never moves backwards.
    pub fn tick(&mut self, now_ms: u64) -> Rev {
        if now_ms > self.wall_ms {
            self.wall_ms = now_ms;
            self.counter = 0;
        } else {
            self.counter = self.counter.saturating_add(1);
        }
        Rev { wall_ms: self.wall_ms, counter: self.counter, device_id: self.node.clone() }
    }

    /// Absorb a remote revision so future local revisions win over it.
    pub fn observe(&mut self, rev: &Rev) {
        if rev.wall_ms > self.wall_ms {
            self.wall_ms = rev.wall_ms;
            self.counter = rev.counter;
        } else if rev.wall_ms == self.wall_ms && rev.counter > self.counter {
            self.counter = rev.counter;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clock_never_goes_backwards() {
        let mut c = Clock::new("a");
        assert_eq!(c.tick(100), Rev { wall_ms: 100, counter: 0, device_id: "a".into() });
        assert_eq!(c.tick(50), Rev { wall_ms: 100, counter: 1, device_id: "a".into() });
        assert_eq!(c.tick(100), Rev { wall_ms: 100, counter: 2, device_id: "a".into() });
        assert_eq!(c.tick(200), Rev { wall_ms: 200, counter: 0, device_id: "a".into() });
    }

    #[test]
    fn observe_advances_clock() {
        let mut c = Clock::new("a");
        c.tick(100);
        c.observe(&Rev { wall_ms: 500, counter: 7, device_id: "b".into() });
        let next = c.tick(500);
        assert_eq!(next, Rev { wall_ms: 500, counter: 8, device_id: "a".into() });
        assert!(Rev { wall_ms: 500, counter: 8, device_id: "a".into() } > Rev { wall_ms: 500, counter: 7, device_id: "b".into() });
        assert_eq!(Rev { wall_ms: 500, counter: 1, device_id: "z".into() }.cmp(&Rev { wall_ms: 500, counter: 1, device_id: "a".into() }), std::cmp::Ordering::Greater);
    }
}
