// Consent page for Supabase Auth's OAuth 2.1 server (project "finances").
// Supabase sends the browser here with ?authorization_id=... when Claude asks to connect.
// The owner signs in with email and password, sees which app is asking, and approves
// or denies. Nothing is stored in the browser: the session lives in this page's memory
// only and is signed out (this session only) once the decision is sent.
"use strict";

const SUPABASE_URL = "https://ndbqvduglqojobhwutwy.supabase.co";
// The publishable key is meant to be public. Data is protected by sign-in and
// row-level security, and sign-ups are turned off.
const PUBLISHABLE_KEY = "sb_publishable_qRFNo1U9VoTGcNDwcG12lw_tNr9qjVJ"; // gitleaks:allow (publishable key, public by design)

const $ = (id) => document.getElementById(id);
const authorizationId = new URLSearchParams(location.search).get("authorization_id");
let accessToken = null;

function show(message, isError = false) {
  $("status").textContent = message;
  $("status").className = isError ? "error" : "";
  $("status").hidden = !message;
}

async function auth(path, { method = "GET", body, token } = {}) {
  const headers = { apikey: PUBLISHABLE_KEY };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: "omit",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.msg || data.error_description || data.message || `Request failed (${res.status})`);
  return data;
}

async function signOutAndGo(url) {
  // scope=local ends only this sign-in, not the tokens Claude gets.
  await auth("/logout?scope=local", { method: "POST", token: accessToken }).catch(() => {});
  accessToken = null;
  location.assign(url);
}

async function signIn(event) {
  event.preventDefault();
  const button = $("signin").querySelector("button");
  button.disabled = true;
  show("Signing in...");
  try {
    const session = await auth("/token?grant_type=password", {
      method: "POST",
      body: { email: $("email").value.trim(), password: $("password").value },
    });
    accessToken = session.access_token;
    $("password").value = "";
    $("signin").hidden = true;
    await loadAuthorization();
  } catch (e) {
    show(e.message, true);
  } finally {
    button.disabled = false;
  }
}

async function loadAuthorization() {
  show("Loading the request...");
  const details = await auth(`/oauth/authorizations/${encodeURIComponent(authorizationId)}`, { token: accessToken });

  // Already approved before for these scopes: Supabase answers with where to go next.
  if (!details.authorization_id && details.redirect_url) {
    show("Already approved. Returning to the app...");
    await signOutAndGo(details.redirect_url);
    return;
  }

  $("client").textContent = details.client?.name || "An unnamed app";
  $("user").textContent = details.user?.email || "";
  let host = details.redirect_uri || "";
  try { host = new URL(details.redirect_uri).host; } catch { /* show it as given */ }
  $("redirect").textContent = host;
  const scopes = $("scopes");
  scopes.replaceChildren();
  for (const s of (details.scope || "").split(" ").filter(Boolean)) {
    const li = document.createElement("li");
    li.textContent = s;
    scopes.append(li);
  }
  show("");
  $("consent").hidden = false;
}

async function decide(action) {
  $("approve").disabled = true;
  $("deny").disabled = true;
  show(action === "approve" ? "Approving..." : "Denying...");
  try {
    const { redirect_url } = await auth(`/oauth/authorizations/${encodeURIComponent(authorizationId)}/consent`, {
      method: "POST",
      token: accessToken,
      body: { action },
    });
    $("consent").hidden = true;
    show("Done. Returning to the app...");
    await signOutAndGo(redirect_url);
  } catch (e) {
    show(e.message, true);
    $("approve").disabled = false;
    $("deny").disabled = false;
  }
}

function start() {
  // Never work inside a frame: another site could overlay the buttons.
  if (window.top !== window.self) {
    show("This page cannot be shown inside another page.", true);
    return;
  }
  if (!authorizationId) {
    show("This page is used only when an app asks to connect to the finances data. There is nothing to do here.");
    return;
  }
  show("");
  $("signin").hidden = false;
  $("signin").addEventListener("submit", signIn);
  $("approve").addEventListener("click", () => decide("approve"));
  $("deny").addEventListener("click", () => decide("deny"));
  $("email").focus();
}

start();
