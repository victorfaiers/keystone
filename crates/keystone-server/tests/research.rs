use axum::http::StatusCode;
use http_body_util::BodyExt;
use keystone_server::{build_router, AiConfig, AppState};
use serde_json::Value;
use tempfile::TempDir;
use tower::ServiceExt;

fn no_ai() -> AiConfig {
    AiConfig::new("http://127.0.0.1:1/v1", "", "auto", 5)
}

fn state_in(dir: &TempDir) -> AppState {
    AppState::new(dir.path().join("data"), dir.path().join("web"), no_ai())
}

async fn call(app: &axum::Router, request: axum::http::Request<axum::body::Body>) -> (StatusCode, Value) {
    let response = app.clone().oneshot(request).await.expect("request");
    let status = response.status();
    let bytes = response.into_body().collect().await.expect("body").to_bytes();
    let value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, value)
}

fn search_request(token: Option<&str>, body: &str) -> axum::http::Request<axum::body::Body> {
    let mut builder = axum::http::Request::builder()
        .method("POST")
        .uri("/api/research/search")
        .header("content-type", "application/json");
    if let Some(token) = token {
        builder = builder.header("authorization", format!("Bearer {token}"));
    }
    builder.body(axum::body::Body::from(body.to_string())).unwrap()
}

async fn register(app: &axum::Router, email: &str) -> String {
    let request = axum::http::Request::builder()
        .method("POST")
        .uri("/api/auth/register")
        .header("content-type", "application/json")
        .header("x-keystone-token", "1")
        .body(axum::body::Body::from(
            serde_json::json!({ "name": "Researcher", "email": email, "password": "longenough1" }).to_string(),
        ))
        .unwrap();
    let (status, body) = call(app, request).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    body["token"].as_str().expect("register token").to_string()
}

#[tokio::test]
async fn research_search_requires_a_signed_in_account() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let (status, body) = call(&app, search_request(None, r#"{"query":"spaced practice"}"#)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    assert_eq!(body["error"], "unauthorized");
}

#[tokio::test]
async fn research_search_validates_queries_before_searching() {
    let dir = TempDir::new().unwrap();
    let app = build_router(state_in(&dir));
    let token = register(&app, "researcher@example.com").await;

    let (status, body) = call(&app, search_request(Some(&token), r#"{"query":"x"}"#)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    assert_eq!(body["error"], "invalid_query");

    let (status, body) = call(&app, search_request(Some(&token), r#"{"queries":[]}"#)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    assert_eq!(body["error"], "invalid_query");

    let five = r#"{"queries":["one study","two study","three study","four study","five study"]}"#;
    let (status, body) = call(&app, search_request(Some(&token), five)).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{body}");
    assert_eq!(body["error"], "too_many_queries");
}
