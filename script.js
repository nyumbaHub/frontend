// Waits for the HTML to load, then finds the button
document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("action-btn");

    // Runs code when the button is clicked
    button.addEventListener("click", () => {
        alert("Awesome! Your JavaScript file is working perfectly!");
    });
});
