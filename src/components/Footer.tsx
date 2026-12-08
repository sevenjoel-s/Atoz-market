import React from 'react';
import { useApp } from '../context/AppContext';

export const Footer: React.FC = () => {
  const { navigate } = useApp();

  const socialLinks = [
    { name: 'Facebook', href: 'https://facebook.com', icon: '/assets/social/facebook.svg' },
    { name: 'Instagram', href: 'https://instagram.com', icon: '/assets/social/instagram.svg' },
    { name: 'TikTok', href: 'https://tiktok.com', icon: '/assets/social/tiktok.svg' },
    { name: 'YouTube', href: 'https://youtube.com', icon: '/assets/social/youtube.svg' },
    { name: 'X', href: 'https://x.com', icon: '/assets/social/x.svg' },
    { name: 'Pinterest', href: 'https://pinterest.com', icon: '/assets/social/pinterest.svg' },
    { name: 'LinkedIn', href: 'https://linkedin.com', icon: '/assets/social/linkedin.svg' },
  ];

  return (
    <footer className="bg-[#2B2BD6] text-white border-t border-white/15 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Compact Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <img
              src="/assets/aistudio/Atoz_app_icon_1b4e4c10.png"
              alt="ATOZ Market Logo"
              className="w-8 h-8 rounded-lg object-cover ring-1 ring-white/25"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="font-display text-base font-extrabold text-white leading-tight">
                ATOZ Market
              </div>
              <div className="text-[11px] font-medium text-white/80">
                Discover. Download. Create.
              </div>
            </div>
          </div>

          {/* Minimized Compact Links */}
          <nav
            aria-label="Footer Navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-white/90"
          >
            <button type="button" onClick={() => navigate('/shop')} className="hover:text-white hover:underline underline-offset-4">Browse</button>
            <button type="button" onClick={() => navigate('/shop?category=posters')} className="hover:text-white hover:underline underline-offset-4">Posters</button>
            <button type="button" onClick={() => navigate('/shop?category=mobile-cover-design')} className="hover:text-white hover:underline underline-offset-4">Mobile Covers</button>
            <button type="button" onClick={() => navigate('/shop?category=artwork')} className="hover:text-white hover:underline underline-offset-4">Artwork</button>
            <button type="button" onClick={() => navigate('/shop?category=music')} className="hover:text-white hover:underline underline-offset-4">Music</button>
            <button type="button" onClick={() => navigate('/studio')} className="hover:text-white hover:underline underline-offset-4">Design Studio</button>
            <button type="button" onClick={() => navigate('/sell')} className="hover:text-white hover:underline underline-offset-4">Sell</button>
            <button type="button" onClick={() => navigate('/download')} className="hover:text-white hover:underline underline-offset-4">Apps</button>
            <button type="button" onClick={() => navigate('/about')} className="hover:text-white hover:underline underline-offset-4">About</button>
            <button type="button" onClick={() => navigate('/contact')} className="hover:text-white hover:underline underline-offset-4">Contact</button>
            <button type="button" onClick={() => navigate('/faq')} className="hover:text-white hover:underline underline-offset-4">FAQ</button>
          </nav>

          {/* Social Media Icon Images */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {socialLinks.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.name}
                title={s.name}
                className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 ring-1 ring-white/20 flex items-center justify-center transition-colors"
              >
                <img
                  src={s.icon}
                  alt={s.name}
                  className="w-4 h-4 object-contain"
                />
              </a>
            ))}
          </div>
        </div>

        {/* Bottom Micro Bar */}
        <div className="mt-4 pt-3 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/75">
          <p>© {new Date().getFullYear()} ATOZ Market. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => navigate('/legal/terms')} className="hover:text-white">Terms</button>
            <button type="button" onClick={() => navigate('/legal/privacy')} className="hover:text-white">Privacy</button>
            <button type="button" onClick={() => navigate('/legal/refund')} className="hover:text-white">Refunds</button>
            <a href="/sitemap.xml" className="hover:text-white">Sitemap</a>
            <button type="button" onClick={() => navigate('/unsubscribe')} className="hover:text-white">
              Email Preferences
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
