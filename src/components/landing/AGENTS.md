# Landing presentation rules

- Seasonal landing accents and compact offer timers share `NewYearOffer`; repeated timers read the existing session deadline, so visual refreshes do not change checkout or pricing.
- Landings fetch only shown products (`useProductsBySkus`); full catalog loads only when a sheet needing it opens; videos/reviews mount near viewport, for mobile speed.
- New Year bundle heroes resolve through `newYearBundleHero`: cached 400/800 variants and a tiny preview serve the campaign image, editor uploads create matching immutable variants, and unknown URLs retain the original-image fallback.
