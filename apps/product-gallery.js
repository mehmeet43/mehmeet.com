for (const gallery of document.querySelectorAll("[data-product-gallery]")) {
    const selector = gallery.querySelector("[data-platform-selector]");
    const buttons = Array.from(selector.querySelectorAll("button"));
    const panels = buttons.map((button) => document.getElementById(button.getAttribute("aria-controls")));

    function showPlatform(activeIndex) {
        buttons.forEach((button, index) => {
            button.setAttribute("aria-pressed", String(index === activeIndex));
            panels[index].hidden = index !== activeIndex;
        });
    }

    buttons.forEach((button, index) => {
        button.addEventListener("click", () => showPlatform(index));
    });
    showPlatform(0);
    selector.hidden = false;
}
