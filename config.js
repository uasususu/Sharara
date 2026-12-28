/* Public settings only. Never put the secret or service_role key in any file. */
window.CONFIG = {
  APP_NAME: 'Sharara',               
  SUPABASE_URL: 'https://yubwryodyittwkqavifn.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_1-z_gZgabBasI0MchYPdvg_DrxDaLu4',
  /* both are public values */
  FIREBASE: {
    apiKey: 'AIzaSyAbn272YQUR9-DIyKPmHBjD47U3l0KjSus',
    authDomain: 'vooo-f17a8.firebaseapp.com',
    projectId: 'vooo-f17a8',
    storageBucket: 'vooo-f17a8.firebasestorage.app',
    messagingSenderId: '1068152112740',
    appId: '1:1068152112740:web:44570c16218d5fe8d48171'
  },
  VAPID_KEY: 'BNyzENoxypms-HHqezLu00vy4mFYadiJL36UtWo5xku5Iq4pIuyNaR5MqarDqXpFffpIkA319Nn2ZYGj0rjsMQc',
  PHOTO_BUCKET: 'profile-photos',
  VERIFY_BUCKET: 'verification-selfies', // private
  GENDERS: ['woman', 'man'],         // must match what your database accepts
  TERMS_URL: 'terms.html',                     // link to the client's terms page
  PRIVACY_URL: 'privacy.html',                   // link to the client's privacy page
  SUPPORT_EMAIL: ''                  // your client's support email
};
