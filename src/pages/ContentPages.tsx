import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Mail, ShieldCheck, Star, UserPlus } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { BlogPost, Product, SellerProfile } from '../types';

export const SellerStorefrontPage: React.FC<{ slugOrId: string }> = ({ slugOrId }) => {
  const { user, notify, navigate } = useApp();
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    apiFetch<{ seller: SellerProfile; products: Product[]; following: boolean }>(`/api/sellers/${slugOrId}`)
      .then((res) => {
        setSeller(res.seller);
        setProducts(res.products || []);
        setFollowing(res.following);
      })
      .catch(() => setSeller(null));
  }, [slugOrId]);

  const toggleFollow = async () => {
    if (!seller) return;
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await apiFetch<{ following: boolean }>(`/api/sellers/${seller.id}/follow`, {
        method: 'POST',
      });
      setFollowing(res.following);
      setSeller((prev) =>
        prev
          ? {
              ...prev,
              followers_count: prev.followers_count + (res.following ? 1 : -1),
            }
          : prev
      );
      notify(res.following ? `Following ${seller.store_name}` : `Unfollowed ${seller.store_name}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update follow.', 'error');
    }
  };

  if (!seller) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Creator Storefront Not Found</h1>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead title={`${seller.store_name} — Creator Store | ATOZ Market`} description={seller.description} />
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-10">
        <div className="flex items-center gap-5">
          <img
            src={seller.profile_image || '/assets/aistudio/Atoz_app_icon_1b4e4c10.png'}
            alt={seller.store_name}
            className="w-20 h-20 rounded-2xl object-cover bg-slate-200 shrink-0"
          />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {seller.store_name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-xl">{seller.description}</p>
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-500 tabular-nums">
              <span className="inline-flex items-center gap-1 text-slate-800 dark:text-slate-200 font-semibold">
                <Star className="w-3.5 h-3.5 fill-[#F4B400] text-[#F4B400]" />
                {Number(seller.rating || 5).toFixed(1)}
              </span>
              <span>·</span>
              <span>{seller.followers_count} Followers</span>
              <span>·</span>
              <span>{products.length} Products</span>
              <span>·</span>
              <span>{seller.country}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void toggleFollow()}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 shrink-0 ${
            following
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
              : 'bg-[#2B2BD6] text-white'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          {following ? 'Following' : 'Follow Creator'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
    <SeoHead
      title="About ATOZ Market — Discover. Download. Create."
      description="ATOZ Market (Digi a-z Market) connects creators and customers through high-quality instant digital products."
    />
    <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 sm:p-10 space-y-6">
      <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
        About ATOZ Market
      </h1>
      <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed">
        <strong>Digi a-z Market (ATOZ Market)</strong> helps creators and customers connect through high-quality digital products across eBooks, music, videos, photography, templates, graphics, and 3D assets.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
        <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900">
          <h2 className="font-display font-bold text-lg text-[#2B2BD6] dark:text-[#00C6B8]">Our Mission</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Empower independent creators worldwide with fair 80% revenue share, encrypted file storage, and effortless global commerce.
          </p>
        </div>
        <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900">
          <h2 className="font-display font-bold text-lg text-[#2B2BD6] dark:text-[#00C6B8]">Instant Digital Delivery</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Every verified purchase unlocks expiring secure download links immediately, backed by transparent commercial licensing.
          </p>
        </div>
      </div>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const { notify } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('Customer Support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // spam honeypot
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, department, subject, message, website }),
      });
      notify(res.message, 'success');
      setSent(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <SeoHead title="Contact Support — ATOZ Market" description="Reach Customer Support, Seller Support, or Business Inquiries at ATOZ Market." />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">Contact Us</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Need help with a digital download, PayPal order, seller application, or partnership?
          </p>
          <div className="space-y-3 text-sm pt-2">
            <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
              <strong className="block">Customer Support</strong>
              <span className="text-xs text-slate-500">Order access, expiring links, refunds</span>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
              <strong className="block">Seller Support</strong>
              <span className="text-xs text-slate-500">Product approvals, payouts, file specs</span>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
              <strong className="block">Business Inquiries</strong>
              <span className="text-xs text-slate-500">Enterprise licensing & partnerships</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
          {sent ? (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-12 h-12 text-[#00C6B8] mx-auto" />
              <h2 className="font-display text-xl font-bold">Message Sent</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Thank you for contacting ATOZ Market. We will respond to your email shortly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="text"
                name="website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                className="hidden"
                aria-hidden="true"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="Customer Support">Customer Support</option>
                <option value="Seller Support">Seller Support</option>
                <option value="Business Inquiries">Business Inquiries</option>
              </select>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we help?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
              <button type="submit" className="w-full py-3 rounded-xl bg-[#2B2BD6] text-white text-sm font-bold">
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const items = [
    ['How do digital downloads work?', 'Immediately after payment is verified, expiring encrypted download links appear in your checkout confirmation and My Downloads library.'],
    ['How do I purchase a product?', 'Add any digital item to your cart or click Buy Now, sign in, and complete checkout via PayPal.'],
    ['Where can I find my downloads?', 'Sign in and open Account -> My Downloads anytime.'],
    ['Can I download purchased products again?', 'Yes. You can issue fresh expiring download tokens from My Downloads whenever needed.'],
    ['How can I become a seller?', 'Visit the Sell page, submit your store details and payout email, and start uploading once approved.'],
    ['What file formats are supported?', 'PDF, EPUB, JPG, PNG, SVG, MP3, WAV, MP4, ZIP, PSD, AI, DOCX, PPTX, GLTF, and XMP.'],
    ['What is your refund policy?', 'Digital products that have not been downloaded or have verified technical defects are eligible for review via Account -> Orders -> Request Refund.'],
    ['How are sellers paid?', 'Sellers keep 80% of net product sales and can request payouts via PayPal or Bank Transfer from their Seller Dashboard.'],
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <SeoHead title="Frequently Asked Questions — ATOZ Market" description="Answers on digital downloads, payments, refunds, and selling on ATOZ Market." />
      <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mb-8">
        Frequently Asked Questions
      </h1>
      <div className="space-y-4">
        {items.map(([q, a]) => (
          <div key={q} className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">{q}</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{a}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const BlogPage: React.FC = () => {
  const [posts, setPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    apiFetch<{ posts: BlogPost[] }>('/api/blog')
      .then((res) => setPosts(res.posts || []))
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SeoHead title="Creator Blog & Digital Commerce Guides — ATOZ Market" description="Tutorials, security deep-dives, and digital selling strategies." />
      <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mb-2">
        ATOZ Market Blog
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-8">
        Guides for digital creators, licensing clarity, and marketplace updates.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {posts.map((post) => (
          <article key={post.id} className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            <img src={post.cover_image} alt={post.title} className="w-full aspect-[4/3] object-cover" />
            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#2B2BD6] dark:text-[#00C6B8]">
                  {post.category} · {post.published_at.slice(0, 10)}
                </p>
                <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {post.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {post.content}
                </p>
              </div>
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> By {post.author_name}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const LegalPage: React.FC<{ docType: string }> = ({ docType }) => {
  const titles: Record<string, { title: string; body: string[] }> = {
    terms: {
      title: 'Terms of Service',
      body: [
        'By accessing ATOZ Market, you agree to abide by our digital commerce and intellectual property policies.',
        'All digital products are licensed, not sold outright. Review each product license (Personal, Commercial, Extended, or Royalty-Free) prior to use.',
        'Account credentials must be kept secure and verified via your personal email address.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      body: [
        'We collect only the information required to verify your account, process PayPal transactions, deliver digital downloads, and fulfill optional newsletter subscriptions.',
        'Private file storage paths and raw payment credentials are never exposed or stored in browser storage.',
        'You can update your marketing consent or unsubscribe at any time from Account Settings or the unsubscribe page.',
      ],
    },
    refund: {
      title: 'Refund Policy',
      body: [
        'Due to the instant nature of digital downloads, completed orders where files have already been downloaded are generally final unless the file is defective or materially misdescribed.',
        'Eligible refund requests submitted through your Orders page are reviewed by an administrator with a full audit record.',
      ],
    },
    copyright: {
      title: 'Copyright & DMCA Policy',
      body: [
        'Sellers may only upload original creations or assets they hold full commercial distribution rights for.',
        'Rights holders may submit a takedown report directly on any product page via the Report button. Verified infringements are removed promptly.',
      ],
    },
    'seller-agreement': {
      title: 'Seller Agreement',
      body: [
        'Approved sellers retain 80% of net verified sales (configurable platform commission is 20%).',
        'Sellers warrant that uploaded files are free of malware and do not infringe third-party copyrights.',
        'Payouts are processed against verified paid order balances.',
      ],
    },
  };

  const doc = titles[docType] || titles.terms;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <SeoHead title={`${doc.title} — ATOZ Market`} description={doc.body[0]} />
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 space-y-4">
        <ShieldCheck className="w-8 h-8 text-[#2B2BD6] dark:text-[#00C6B8]" />
        <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">{doc.title}</h1>
        {doc.body.map((p) => (
          <p key={p} className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {p}
          </p>
        ))}
      </div>
    </div>
  );
};

export const UnsubscribePage: React.FC = () => {
  const { notify } = useApp();
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter/unsubscribe', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      notify(res.message, 'success');
      setDone(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to unsubscribe.', 'error');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
        <Mail className="w-10 h-10 text-[#2B2BD6] mx-auto" />
        <h1 className="font-display text-2xl font-bold">Email Preferences</h1>
        {done ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            You have been unsubscribed from marketing campaigns. Transactional receipts for purchases remain unaffected.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-xs text-slate-500">Enter your email address to opt out of promotional emails.</p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-bold">
              Unsubscribe
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
