# Calgary Sharing Preview Configuration

Both Calgary public routes now return crawler-visible, route-specific title, description, canonical, Open Graph, and Twitter metadata from the production Express server. This prevents WhatsApp and iMessage from inheriting Vancouver’s default social card.

| Route | Canonical | Preview Image |
|---|---|---|
| Currie listing | `https://premiumstays.vip/calgary-currie` | `https://premiumstays.vip/manus-storage/currie-neighbourhood-preview_47e1d179.jpg` |
| Neighbourhood guide | `https://premiumstays.vip/calgary-currie/neighbourhood` | `https://premiumstays.vip/manus-storage/currie-neighbourhood-preview_47e1d179.jpg` |

The dedicated image is 1200 by 630 pixels and combines Currie property photography with the RoyalSTR Currie lockup. It is stored through project asset delivery rather than bundled into the application source.
