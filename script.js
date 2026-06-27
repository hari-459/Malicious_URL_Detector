const messages = [
  "Connecting to secure server...",
  "Verifying credentials...",
  "Encrypting data...",
  "Access granted ✅"
];

let i = 0;
const status = document.getElementById("status");

setInterval(() => {
  status.innerText = messages[i];
  i++;
}, 1200);

// Redirect after 5s
setTimeout(() => {
  window.location.href = "dashboard.html"; // change this
}, 5000);