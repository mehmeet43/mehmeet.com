/* --------------------------------------------------
   Language Selector — Vanilla JavaScript behavior

   Accessibility requirements:
   - Keyboard navigation (Enter/Space to toggle, arrow keys to navigate, Escape to close)
   - Visible focus indicators
   - Correct aria-expanded state
   - Accessible static links (work without JavaScript)
   -------------------------------------------------- */

(function () {
    "use strict";

    var triggerSelector = ".lang-trigger";
    var listSelector = ".lang-list";
    var itemSelector = ".lang-item";

    function initLanguageSelectors() {
        var triggers = document.querySelectorAll(triggerSelector);

        triggers.forEach(function (trigger) {
            var list = trigger.parentElement.querySelector(listSelector);
            if (!list) return;

            var isOpen = false;

            function open() {
                list.hidden = false;
                trigger.setAttribute("aria-expanded", "true");
                isOpen = true;
            }

            function close() {
                list.hidden = true;
                trigger.setAttribute("aria-expanded", "false");
                isOpen = false;
            }

            function toggle() {
                if (isOpen) close(); else open();
            }

            // Click / Enter / Space to toggle
            trigger.addEventListener("click", function (evt) {
                evt.preventDefault();
                toggle();
            });

            trigger.addEventListener("keydown", function (evt) {
                if (evt.key === "Enter" || evt.key === " ") {
                    evt.preventDefault();
                    toggle();
                } else if (evt.key === "Escape" && isOpen) {
                    evt.preventDefault();
                    close();
                    trigger.focus();
                } else if (evt.key === "ArrowDown" && !isOpen) {
                    evt.preventDefault();
                    open();
                    var first = list.querySelector(itemSelector);
                    if (first) first.focus();
                }
            });

            // Arrow key navigation within list
            list.addEventListener("keydown", function (evt) {
                var items = Array.from(list.querySelectorAll(itemSelector));
                var index = items.indexOf(document.activeElement);

                if (evt.key === "ArrowDown") {
                    evt.preventDefault();
                    var next = items[(index + 1) % items.length];
                    if (next) next.focus();
                } else if (evt.key === "ArrowUp") {
                    evt.preventDefault();
                    var prev = items[(index - 1 + items.length) % items.length];
                    if (prev) prev.focus();
                } else if (evt.key === "Escape") {
                    evt.preventDefault();
                    close();
                    trigger.focus();
                } else if (evt.key === "Tab") {
                    evt.preventDefault();
                    close();
                    trigger.focus();
                }
            });

            // Close when clicking outside
            document.addEventListener("click", function (evt) {
                if (!trigger.contains(evt.target) && !list.contains(evt.target)) {
                    close();
                }
            });
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initLanguageSelectors);
    } else {
        initLanguageSelectors();
    }

})();
