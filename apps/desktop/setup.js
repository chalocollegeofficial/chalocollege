document.getElementById("connect").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await window.workspaceConnection.connect(
      document.getElementById("url").value,
    );
  } catch {
    document.getElementById("error").textContent =
      "Check the address and use a secure HTTPS connection.";
  }
});
