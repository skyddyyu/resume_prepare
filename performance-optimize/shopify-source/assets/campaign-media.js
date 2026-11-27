export function mountCampaignMedia(template) {
  const images = template.content.querySelectorAll("img");
  for (const image of images) image.fetchPriority = "low";
  template.replaceWith(template.content);
}
