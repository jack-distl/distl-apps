// Retainers recorded against a client (client_retainers.service_type).
// Keys match the schema enum. Edit client asks for the four that something
// reads (the SEO plan's hours, the plan tabs and the plans' defaults); the
// others stay in the enum so older rows keep their label.

export const SERVICE_TYPES = ['seo', 'google_ads', 'social_media', 'email']

export const SERVICE_LABELS = {
  seo: 'SEO',
  google_ads: 'Google Ads',
  social_media: 'Social media (paid and organic)',
  programmatic: 'Programmatic',
  email: 'Email',
  branding: 'Branding',
  web: 'Web',
}
