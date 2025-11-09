const ADMIN_SESSION_KEY = "admin_logged_in";

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_URL = "https://mffvowwahxmpoxjlweat.supabase.co";  
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1mZnZvd3dhaHhtcG94amx3ZWF0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA3NDA0NjIsImV4cCI6MjA3NjMxNjQ2Mn0.Z8abJ5uRqvFNloaFLWe9Mb1SSHtf391Gjtyzt1G9Jp4";               
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const adminLoginPage   = document.getElementById("adminLoginPage");
const resultsPage      = document.getElementById("resultsPage");
const adminPassInput   = document.getElementById("adminPasswordInput");
const adminLoginBtn    = document.getElementById("adminLoginBtn");
const adminLoginError  = document.getElementById("adminLoginError");
const resultsTableBody = document.querySelector("#resultsTable tbody");
const refreshBtn       = document.getElementById("refreshBtn");
const logoutBtn        = document.getElementById("logoutBtn");

document.getElementById("goStudentBtn").addEventListener("click", () => {
    window.location.href = "index.html";
});

adminLoginBtn.addEventListener("click", async () => {
  const enteredPass = adminPassInput.value.trim();
  adminLoginError.hidden = true;

  // Check password against Supabase table
  const { data, error } = await supabase
    .from("admin_settings")
    .select("admin_password")
    .single();

  if (error) {
    console.error(error);
    adminLoginError.textContent = "Error connecting to server";
    adminLoginError.hidden = false;
    return;
  }

  if (data.admin_password === enteredPass) {
    // Login success
    adminPassInput.value = "";
    showResultsPage();
    loadResults();

    sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
  } else {
    // Wrong password
    adminLoginError.textContent = "Incorrect password";
    adminLoginError.style = "color:red;"
    adminLoginError.hidden = false;
  }
});

adminPassInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter"){
        adminLoginBtn.click();
    }
});

// LOAD RESULTS TABLE
async function loadResults() {
  resultsTableBody.innerHTML = "<tr><td colspan='3'>Loading...</td></tr>";

  const { data, error } = await supabase
    .from("results")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    resultsTableBody.innerHTML = "<tr><td colspan='3'>Could not load results</td></tr>";
    console.error(error);
    return;
  }

  if (!data.length) {
    resultsTableBody.innerHTML = "<tr><td colspan='3'>No results yet</td></tr>";
    return;
  }

  resultsTableBody.innerHTML = "";

  data.forEach(row => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${row.name}</td>
      <td>${row.score}</td>
      <td>${new Date(row.created_at).toLocaleString()}</td>
    `;
    resultsTableBody.appendChild(tr);
  });
}

refreshBtn.addEventListener("click", loadResults);

//LOGOUT
logoutBtn.addEventListener("click", () => {
  showLoginPage();

  sessionStorage.removeItem(ADMIN_SESSION_KEY);
});

function showLoginPage() {
  adminLoginPage.style.display = "flex";
  resultsPage.style.display = "none";
}

function showResultsPage() {
  adminLoginPage.style.display = "none";
  resultsPage.style.display = "flex";
}

if (sessionStorage.getItem(ADMIN_SESSION_KEY) === "true") {
    showResultsPage();
    loadResults();
} else {
    showLoginPage();
}