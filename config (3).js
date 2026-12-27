/* Public settings only. Never put the secret or service_role key in any file. */
window.CONFIG = {
  APP_NAME: 'Ember',                 // placeholder name, change it here
  SUPABASE_URL: 'https://yubwryodyittwkqavifn.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_1-z_gZgabBasI0MchYPdvg_DrxDaLu4',
  PHOTO_BUCKET: 'photos',            // change to your Storage bucket names
  VERIFY_BUCKET: 'verification',     // must be a PRIVATE bucket
  GENDERS: ['woman', 'man'],         // must match what your database accepts
  TERMS_URL: '',                     // link to the client's terms page
  PRIVACY_URL: '',                   // link to the client's privacy page
  SUPPORT_EMAIL: ''                  // your client's support email
};
