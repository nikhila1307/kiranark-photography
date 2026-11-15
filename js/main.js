
/* =====================================================
   KIRANARK PHOTOGRAPHY
   Main JavaScript
   ===================================================== */


/* =====================================================
   1. BUSINESS CONFIGURATION
   ===================================================== */

const business = {
    whatsapp: "917676673711",
    phone: "+91 7676673711",

    instagram: "https://www.instagram.com/kiranarkphotography?psln=ZGo1bW5mbDY2OHc5",

    facebook: "https://www.facebook.com/kiran.17.07/",

    youtube: "https://www.youtube.com/@kiranARK.photography"
};


/* =====================================================
   2. MOBILE NAVIGATION
   ===================================================== */

const menuToggle = document.getElementById("menuToggle");
const navigation = document.getElementById("navigation");

// Select every link inside the navigation.
const navLinks = navigation
    ? navigation.querySelectorAll("a")
    : [];

// Close the mobile navigation.
function closeMenu() {

    if (!menuToggle || !navigation) return;

    navigation.classList.remove("active");
    menuToggle.classList.remove("active");

    document.body.classList.remove("menu-open");

    menuToggle.setAttribute("aria-expanded", "false");
}


// Set up mobile navigation.
if (menuToggle && navigation) {

    // Toggle menu when burger button is clicked.
    menuToggle.addEventListener("click", function (event) {

        event.stopPropagation();

        const isOpen = !navigation.classList.contains("active");

        navigation.classList.toggle("active", isOpen);
        menuToggle.classList.toggle("active", isOpen);

        document.body.classList.toggle("menu-open", isOpen);

        menuToggle.setAttribute(
            "aria-expanded",
            String(isOpen)
        );

    });


    // Close menu when any navigation link is clicked.
    navLinks.forEach(link => {

        link.addEventListener("click", function () {

            closeMenu();

        });

    });


    // Close menu when clicking outside.
    document.addEventListener("click", function (event) {

        if (
            navigation.classList.contains("active") &&
            !navigation.contains(event.target) &&
            !menuToggle.contains(event.target)
        ) {

            closeMenu();

        }

    });


    // Close menu when switching to desktop.
    window.addEventListener("resize", function () {

        if (window.innerWidth > 768) {

            closeMenu();

        }

    });

}


/* =====================================================
   3. COPYRIGHT YEAR
   ===================================================== */

const currentYear = document.getElementById("currentYear");

if (currentYear) {

    currentYear.textContent = new Date().getFullYear();

}


/* =====================================================
   4. WHATSAPP ENQUIRY
   ===================================================== */

const whatsappButton = document.getElementById("whatsappButton");

const enquiryMessage =
    "Hello Kiranark Photography! I would like to enquire about your photography services. Please share more details.";

if (whatsappButton) {

    whatsappButton.href =
        "https://wa.me/" +
        business.whatsapp +
        "?text=" +
        encodeURIComponent(enquiryMessage);

    whatsappButton.target = "_blank";

    whatsappButton.rel = "noopener noreferrer";

}


/* =====================================================
   5. SOCIAL MEDIA LINKS
   ===================================================== */

// Instagram
const instagramLink = document.getElementById("instagramLink");

if (instagramLink) {

    instagramLink.href = business.instagram;

    instagramLink.target = "_blank";

    instagramLink.rel = "noopener noreferrer";

}


// Facebook
const facebookLink = document.getElementById("facebookLink");

if (facebookLink) {

    facebookLink.href = business.facebook;

    facebookLink.target = "_blank";

    facebookLink.rel = "noopener noreferrer";

}


// YouTube
const youtubeLink = document.getElementById("youtubeLink");

if (youtubeLink) {

    youtubeLink.href = business.youtube;

    youtubeLink.target = "_blank";

    youtubeLink.rel = "noopener noreferrer";

}


/* =====================================================
   6. SCROLL REVEAL ANIMATION
   ===================================================== */

// Elements that animate when entering the viewport.
const revealElements = document.querySelectorAll(
    ".intro-content, " +
    ".section-heading, " +
    ".portfolio-item, " +
    ".service-card, " +
    ".why-heading, " +
    ".why-point, " +
    ".contact-content"
);


// Add reveal class.
revealElements.forEach(element => {

    element.classList.add("reveal");

});


// Animate elements when visible.
if ("IntersectionObserver" in window) {

    const observer = new IntersectionObserver(

        (entries, observer) => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {

                    entry.target.classList.add("visible");

                    observer.unobserve(entry.target);

                }

            });

        },

        {
            threshold: 0.12
        }

    );

    revealElements.forEach(element => {

        observer.observe(element);

    });

} else {

    // Fallback for older browsers.
    revealElements.forEach(element => {

        element.classList.add("visible");

    });

}


/* =====================================================
   7. ACTIVE NAVIGATION
   ===================================================== */

// Highlight navigation link based on visible section.
const sections = document.querySelectorAll("main section[id]");

if ("IntersectionObserver" in window) {

    const sectionObserver = new IntersectionObserver(

        entries => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {

                    navLinks.forEach(link => {

                        const targetSection =
                            link.getAttribute("href");

                        // Only highlight links pointing to page sections.
                        if (targetSection && targetSection.startsWith("#")) {

                            link.classList.toggle(
                                "active",
                                targetSection === "#" + entry.target.id
                            );

                        }

                    });

                }

            });

        },

        {
            rootMargin: "-30% 0px -60% 0px"
        }

    );

    sections.forEach(section => {

        sectionObserver.observe(section);

    });

}


/* =====================================================
   8. HEADER SCROLL EFFECT
   ===================================================== */

const header = document.getElementById("header");

if (header) {

    window.addEventListener("scroll", function () {

        if (window.scrollY > 50) {

            header.classList.add("scrolled");

        } else {

            header.classList.remove("scrolled");

        }

    });

}


/* =====================================================
   9. PHONE NUMBER LINKS
   ===================================================== */

// Automatically update all contact phone links.
document.querySelectorAll(".contact-phone").forEach(link => {

    link.href = "tel:" + business.phone.replace(/\s+/g, "");

});
