window.StillroomVendorCatalog = {
  finance: {
    months: 12,
    rates: Array.from({ length: 2400 }, (_, index) => ({
      market: String(index % 9), term: [3, 6, 12, 18][index % 4], reference: "LAB_" + (10000 + index),
      bucket: index % 50, rate: ((index * 31) % 197) / 10000
    }))
  },
  reviews: [
    { tag: "cooling", weight: 1.02 }, { tag: "quality", weight: 1.04 }, { tag: "firmness", weight: 1 }
  ],
  chat: { available: true },
  engagement: {
    headlines: ["Weekend delivery options are easy to compare", "Explore the Stillroom comfort collection"],
    recommendations: [
      { title: "Cooling mattresses", href: "#catalog" },
      { title: "Bedding and frames", href: "#categories" },
      { title: "Room inspiration", href: "#rooms" }
    ]
  }
};
