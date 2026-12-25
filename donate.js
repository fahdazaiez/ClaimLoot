const donateBox = document.getElementById("donateBox");
document.getElementById("donate").addEventListener("click", event => {
  event.preventDefault();
  donateBox.showModal();
});
document.getElementById("donateClose").addEventListener("click", () => donateBox.close());
document.getElementById("donate").removeAttribute("title"); // drop the old "coming soon" tooltip
