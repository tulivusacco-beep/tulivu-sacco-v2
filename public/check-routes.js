const routes = ['', 'about', 'membership', 'share-ownership', 'savings', 'loans', 'loans/apply', 'loan-calculator', 'how-it-works', 'faq', 'contact', 'privacy', 'terms', 'complaints', 'support', 'login', 'register', 'dashboard', 'admin', 'admin/members', 'admin/loans', 'shares/buy'];
(async () => {
  for (const r of routes) {
    const res = await fetch('http://localhost:8123/' + r);
    const text = await res.text();
    const title = (text.match(/<title>([^<]*)<\/title>/) || [])[1] || '(no title)';
    console.log(res.status, '/' + r, '|', title);
  }
  process.exit(0);
})();
