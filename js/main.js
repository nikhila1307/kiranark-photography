
/* =====================================================
   KIRANARK PHOTOGRAPHY
   Main JavaScript
   ===================================================== */


/* 1. BUSINESS CONFIGURATION
----------------------------------------------------- */

// Replace these sample values with the actual details.

const business = {
    whatsapp: "919535620310",
    phone: "+91 9535620310",
    instagram: "https://www.instagram.com/kiranarkphotography?psln=ZGo1bW5mbDY2OHc5",
    facebook: "https://www.facebook.com/kiran.17.07/",
    youtube: "https://www.youtube.com/@kiranARK.photography"
};


/* 2. MOBILE NAVIGATION
----------------------------------------------------- */

const menuToggle = document.getElementById("menuToggle");
const navigation = document.getElementById("navigation");
const navLinks = document.querySelectorAll(".nav-link");

function closeMenu() {
    navigation.classList.remove("active");
    menuToggle.classList.remove("active");
    document.body.classList.remove("menu-open");
    menuToggle.setAttribute("aria-expanded", "false");
}

menuToggle.addEventListener("click", () => {

    const isOpen = navigation.classList.toggle("active");

    menuToggle.classList.toggle("active", isOpen);
    document.body.classList.toggle("menu-open", isOpen);

    menuToggle.setAttribute("aria-expanded", String(isOpen));

});

navLinks.forEach(link => {

    link.addEventListener("click", () => {
        closeMenu();
    });

});


/* 3. COPYRIGHT YEAR
----------------------------------------------------- */

const currentYear = document.getElementById("currentYear");

currentYear.textContent = new Date().getFullYear();


/* 4. WHATSAPP ENQUIRY
----------------------------------------------------- */

const whatsappButton = document.getElementById("whatsappButton");

const enquiryMessage =
    "Hello Kiranark Photography! I would like to enquire about your photography services. Please share more details.";

whatsappButton.href =
    "https://wa.me/" +
    business.whatsapp +
    "?text=" +
    encodeURIComponent(enquiryMessage);

whatsappButton.target = "_blank";
whatsappButton.rel = "noopener";


/* 5. SOCIAL MEDIA LINKS
----------------------------------------------------- */

document.getElementById("instagramLink").href = business.instagram;

document.getElementById("facebookLink").href = business.facebook;

const youtubeLink = document.getElementById("youtubeLink");

if (youtubeLink) {
    youtubeLink.href = business.youtube;
}


/* 6. SCROLL REVEAL ANIMATION
----------------------------------------------------- */

const revealElements = document.querySelectorAll(
    ".intro-content, .section-heading, .portfolio-item, " +
    ".service-card, .why-heading, .why-point, .contact-content"
);

revealElements.forEach(element => {
    element.classList.add("reveal");
});

const observer = new IntersectionObserver((entries, observer) => {

    entries.forEach(entry => {

        if (entry.isIntersecting) {

            entry.target.classList.add("visible");

            observer.unobserve(entry.target);

        }

    });

}, {
    threshold: 0.12
});

revealElements.forEach(element => {
    observer.observe(element);
});


/* 7. ACTIVE NAVIGATION
----------------------------------------------------- */

const sections = document.querySelectorAll("main section[id]");

const sectionObserver = new IntersectionObserver(entries => {

    entries.forEach(entry => {

        if (entry.isIntersecting) {

            navLinks.forEach(link => {

                link.classList.toggle(
                    "active",
                    link.getAttribute("href") === "#" + entry.target.id
                );

            });

        }

    });

}, {
    rootMargin: "-30% 0px -60% 0px"
});

sections.forEach(section => {
    sectionObserver.observe(section);
});


/* 8. HEADER SCROLL EFFECT
----------------------------------------------------- */

const header = document.getElementById("header");

window.addEventListener("scroll", () => {

    if (window.scrollY > 50) {
        header.classList.add("scrolled");
    } else {
        header.classList.remove("scrolled");
    }

});


