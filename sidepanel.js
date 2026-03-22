document.getElementById("open-btn").addEventListener("click", () => {
  chrome.tabs.create({ url: "https://www.tumblr.com/dashboard" });
});
