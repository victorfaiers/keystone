//! FSRS-inspired spaced-repetition scheduler.
//!
//! Each card tracks memory stability (days until recall probability falls to
//! 90%), difficulty (1–10) and its current phase. The next review interval is
//! derived from the updated stability, so cards you find easy move out faster
//! and lapses come back sooner.

use crate::model::{Card, CardState};
use crate::util::{format_interval, DAY_MS, MINUTE_MS};
use serde::{Deserialize, Serialize};

/// Target recall probability: 90%.
pub const DESIRED_RETENTION: f64 = 0.9;
/// Decay used by the power-law forgetting curve.
const DECAY: f64 = -0.5;
/// `FACTOR / (-DECAY) = 1`, so an interval of S days gives R = 0.9.
const FACTOR: f64 = 19.0 / 81.0;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Preview {
    pub rating: u8,
    pub label: String,
    pub due_at: u64,
}

/// Probability of recalling a card after `elapsed_days` with stability `stability`.
pub fn retrievability(elapsed_days: f64, stability: f64) -> f64 {
    if stability <= 0.0 {
        return 0.0;
    }
    let t = elapsed_days.max(0.0);
    (1.0 + FACTOR * t / stability).powf(DECAY)
}

/// Interval in whole days for a target stability at 90% desired retention.
pub fn stability_to_days(stability: f64) -> u32 {
    stability.round().clamp(1.0, 3650.0) as u32
}

fn due_in_days(now_ms: u64, stability: f64) -> u64 {
    now_ms.saturating_add(stability_to_days(stability) as u64 * DAY_MS)
}

/// Apply one review. `rating`: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.
pub fn apply_review(card: &mut Card, rating: u8, now_ms: u64) {
    let rating = rating.clamp(1, 4);
    let previous_review = card.last_review_at;
    let elapsed_days = previous_review
        .map(|t| now_ms.saturating_sub(t) as f64 / DAY_MS as f64)
        .unwrap_or(0.0);
    let phase = card.state;

    card.reps = card.reps.saturating_add(1);
    card.last_review_at = Some(now_ms);

    match phase {
        CardState::New => {
            card.difficulty = match rating {
                1 => 6.8,
                2 => 5.8,
                3 => 5.0,
                _ => 4.0,
            };
            card.stability = match rating {
                1 => 0.2,
                2 => 0.5,
                3 => 1.0,
                _ => 4.0,
            };
            match rating {
                1 => {
                    card.state = CardState::Learning;
                    card.step = 0;
                    card.due_at = now_ms + MINUTE_MS;
                }
                2 => {
                    card.state = CardState::Learning;
                    card.step = 0;
                    card.due_at = now_ms + 6 * MINUTE_MS;
                }
                3 => {
                    card.state = CardState::Learning;
                    card.step = 1;
                    card.due_at = now_ms + 10 * MINUTE_MS;
                }
                _ => {
                    card.state = CardState::Review;
                    card.step = 0;
                    card.due_at = due_in_days(now_ms, card.stability);
                }
            }
        }
        CardState::Learning => match rating {
            1 => {
                card.step = 0;
                card.due_at = now_ms + MINUTE_MS;
                card.stability = (card.stability * 0.6).max(0.2);
                card.difficulty = (card.difficulty + 0.3).min(10.0);
            }
            2 => {
                card.due_at = now_ms + 5 * MINUTE_MS;
                card.difficulty = (card.difficulty + 0.15).min(10.0);
            }
            3 => {
                if card.step == 0 {
                    card.step = 1;
                    card.due_at = now_ms + 10 * MINUTE_MS;
                } else {
                    card.state = CardState::Review;
                    card.step = 0;
                    card.stability = card.stability.max(1.0);
                    card.due_at = due_in_days(now_ms, card.stability);
                }
            }
            _ => {
                card.state = CardState::Review;
                card.step = 0;
                card.stability = card.stability.max(4.0);
                card.difficulty = (card.difficulty - 0.4).clamp(1.0, 10.0);
                card.due_at = due_in_days(now_ms, card.stability);
            }
        },
        CardState::Review => {
            let r = retrievability(elapsed_days, card.stability);
            let s = card.stability.max(0.1);
            match rating {
                1 => {
                    card.lapses = card.lapses.saturating_add(1);
                    card.state = CardState::Relearning;
                    card.step = 0;
                    card.difficulty = (card.difficulty + 1.0).min(10.0);
                    card.stability = (s * (0.30 + 0.04 * card.difficulty)).clamp(0.3, 30.0);
                    card.due_at = now_ms + MINUTE_MS;
                }
                2 => {
                    card.difficulty = (card.difficulty + 0.4).min(10.0);
                    card.stability = (s * (1.10 + 0.55 * (1.0 - r).max(0.0))).min(3650.0);
                    card.due_at = due_in_days(now_ms, card.stability);
                }
                3 => {
                    card.difficulty = (card.difficulty - 0.15).clamp(1.0, 10.0);
                    card.stability = (s * (1.25 + 1.35 * (1.0 - r).max(0.0))).min(3650.0);
                    card.due_at = due_in_days(now_ms, card.stability);
                }
                _ => {
                    card.difficulty = (card.difficulty - 0.55).clamp(1.0, 10.0);
                    card.stability = (s * (1.45 + 1.85 * (1.0 - r).max(0.0))).min(3650.0);
                    card.due_at = due_in_days(now_ms, card.stability);
                }
            }
        }
        CardState::Relearning => match rating {
            1 => {
                card.step = 0;
                card.due_at = now_ms + MINUTE_MS;
            }
            2 => {
                card.due_at = now_ms + 5 * MINUTE_MS;
            }
            3 => {
                if card.step == 0 {
                    card.step = 1;
                    card.due_at = now_ms + 10 * MINUTE_MS;
                } else {
                    card.state = CardState::Review;
                    card.step = 0;
                    card.stability = card.stability.max(1.0);
                    card.due_at = due_in_days(now_ms, card.stability);
                }
            }
            _ => {
                card.state = CardState::Review;
                card.step = 0;
                card.stability = (card.stability * 1.25).max(1.0).min(3650.0);
                card.difficulty = (card.difficulty - 0.3).clamp(1.0, 10.0);
                card.due_at = due_in_days(now_ms, card.stability);
            }
        },
    }

    // Guard against due times in the past on unusual clocks.
    if card.due_at <= now_ms {
        card.due_at = now_ms + MINUTE_MS;
    }
}

/// Four answer-button previews for the current card.
pub fn previews(card: &Card, now_ms: u64) -> Vec<Preview> {
    let mut out = Vec::with_capacity(4);
    for rating in 1..=4u8 {
        let mut clone = card.clone();
        apply_review(&mut clone, rating, now_ms);
        let delta = clone.due_at.saturating_sub(now_ms);
        out.push(Preview { rating, label: format_interval(delta), due_at: clone.due_at });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::CardType;

    fn card() -> Card {
        Card::new(
            "card-1".into(),
            "deck-1".into(),
            Some("biology".into()),
            CardType::Basic,
            "Front".into(),
            "Back".into(),
            "dev-a",
            1_700_000_000_000,
        )
    }

    #[test]
    fn retrievability_matches_target_stability() {
        let r = retrievability(10.0, 10.0);
        assert!((r - DESIRED_RETENTION).abs() < 0.002, "r={r}");
        assert!(retrievability(5.0, 10.0) > retrievability(20.0, 10.0));
        assert!((retrievability(0.0, 10.0) - 1.0).abs() < 1e-9);
        assert_eq!(stability_to_days(0.1), 1);
    }

    #[test]
    fn new_card_ratings_are_ordered() {
        let now = 1_700_000_000_000u64;
        let base = card();
        let p = previews(&base, now);
        assert_eq!(p.len(), 4);
        assert_eq!(p[0].label, "1m");
        assert_eq!(p[1].label, "6m");
        assert_eq!(p[2].label, "10m");
        assert_eq!(p[3].label, "4d");
        for i in 1..4 {
            assert!(p[i].due_at > p[i - 1].due_at, "rating {i} should wait longer");
        }
    }

    #[test]
    fn good_twice_graduates_to_review() {
        let mut c = card();
        let now = 1_700_000_000_000u64;
        apply_review(&mut c, 3, now);
        assert_eq!(c.state, CardState::Learning);
        assert_eq!(c.step, 1);
        assert_eq!(c.due_at, now + 10 * MINUTE_MS);
        apply_review(&mut c, 3, now + 10 * MINUTE_MS);
        assert_eq!(c.state, CardState::Review);
        assert_eq!(c.due_at, now + 10 * MINUTE_MS + DAY_MS);
        assert_eq!(c.reps, 2);
    }

    #[test]
    fn easy_graduates_immediately() {
        let mut c = card();
        let now = 1_700_000_000_000u64;
        apply_review(&mut c, 4, now);
        assert_eq!(c.state, CardState::Review);
        assert_eq!(c.due_at, now + 4 * DAY_MS);
        assert_eq!(c.stability, 4.0);
    }

    #[test]
    fn review_interval_grows_and_lapse_shrinks() {
        let mut c = card();
        let now = 1_700_000_000_000u64;
        apply_review(&mut c, 4, now);
        let s0 = c.stability;
        let first_due = c.due_at;
        apply_review(&mut c, 3, first_due);
        let s1 = c.stability;
        assert!(s1 > s0, "stability should grow: {s0} -> {s1}");
        assert!(c.due_at > first_due + 3 * DAY_MS);
        assert_eq!(c.difficulty < 4.0, true);

        let after_good = c.stability;
        let due = c.due_at;
        apply_review(&mut c, 1, due);
        assert_eq!(c.state, CardState::Relearning);
        assert_eq!(c.lapses, 1);
        assert!(c.stability < after_good);
        assert!(c.difficulty > 4.0);
    }

    #[test]
    fn hard_and_easy_produce_different_intervals_for_mature_cards() {
        let now = 1_700_000_000_000u64;
        let mut c = card();
        apply_review(&mut c, 4, now);
        let second = c.due_at;
        apply_review(&mut c, 4, second);
        let mut hard = c.clone();
        let mut easy = c.clone();
        let due = c.due_at;
        apply_review(&mut hard, 2, due);
        apply_review(&mut easy, 4, due);
        assert!(easy.due_at > hard.due_at);
        assert!(hard.due_at > c.due_at);
        assert!(easy.stability > hard.stability);
    }
}
