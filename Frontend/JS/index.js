document.addEventListener("DOMContentLoaded", () => {
  const faqItems = document.querySelectorAll(".faq-item");

  faqItems.forEach((item) => {
    const questionBtn = item.querySelector(".faq-question");

    questionBtn.addEventListener("click", () => {
      const isOpen = item.classList.contains("active");

      faqItems.forEach((other) => other.classList.remove("active"));

      if (!isOpen) {
        item.classList.add("active");
      }
    });
  });
});