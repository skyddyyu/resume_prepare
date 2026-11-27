export function bindQuiz(section) {
  const form = section.querySelector("[data-quiz]");
  const dialog = form.closest("dialog");
  const result = dialog.querySelector("[data-quiz-result]");
  const copy = dialog.querySelector("[data-quiz-copy]");
  dialog.querySelector("[data-quiz-status]").hidden = true;
  form.hidden = false;
  form.addEventListener("submit", event => {
    event.preventDefault();
    const position = new FormData(form).get("position");
    if (!position) return;
    form.hidden = true;
    result.hidden = false;
    copy.textContent = position;
  });
  dialog.addEventListener("close", () => {
    form.hidden = false;
    form.reset();
    result.hidden = true;
  });
}
