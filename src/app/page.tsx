import type { Metadata } from 'next';
import { getContent } from '@/lib/content/store';
import { textOf, type SectionId, type SiteContent, type Track } from '@/lib/content/types';
import { getTracks } from '@/lib/youtube';
import { COPY_KEYS, type CopyKey, type L } from '@/lib/content/copy';
import { T } from '@/components/T';
import { BrandIcon } from '@/components/Icon';
import NavTools from '@/components/NavTools';
import Music from '@/components/Music';
import Faq from '@/components/Faq';
import RequestDialog from '@/components/RequestDialog';
import MixDesk from '@/components/MixDesk';

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const { content } = await getContent();
  const title = textOf(content, 'meta.title');
  const description = textOf(content, 'meta.description');
  const image = content.profile.ogImage || content.profile.avatar || '/avatar-512.jpg';
  return {
    title: title.en,
    description: description.en,
    openGraph: { title: title.en, description: description.en, images: [image], type: 'website' },
    twitter: { card: 'summary', title: title.en, description: description.en, images: [image] },
  };
}

function texts(content: SiteContent) {
  const out = {} as Record<CopyKey, L>;
  for (const k of COPY_KEYS) out[k] = textOf(content, k);
  return out;
}

export default async function Home() {
  const { content } = await getContent();
  const { tracks, live } = await getTracks(content).catch(() => ({ tracks: [] as Track[], live: false }));
  const t = texts(content);
  const p = content.profile;
  const avatar = p.avatar || '/avatar-512.webp';
  const channel = content.links.find((x) => x.icon === 'youtube')?.url || 'https://www.youtube.com/@zeikouch';
  const visible = content.sections.order.filter((s) => !content.sections.hidden.includes(s));
  const latest = tracks.find((x) => x.category === 'covers' && x.videoId) ?? tracks.find((x) => x.videoId);
  const mixes = tracks.filter((x) => x.category === 'mixing' && x.videoId).slice(0, 3);

  const sections: Record<SectionId, JSX.Element> = {
    works: (
      <section className="section" id="works" key="works">
        <div className="wrap">
          <Music
            tracks={tracks}
            live={live}
            channel={channel}
            labels={{
              title: t['works.title'], sub: t['works.sub'], covers: t['works.tab.covers'], collab: t['works.tab.collab'],
              mixing: t['works.tab.mixing'], empty: t['works.empty'], openChannel: t['works.openChannel'], feedDown: t['works.feedDown'],
              video: t['works.video'], audio: t['works.audio'], vocal: t['works.vocal'], with: t['works.with'], views: t['works.views'],
              external: t['works.external'],
            }}
          />
        </div>
      </section>
    ),
    mixing: (
      <section className="section" id="mixing" key="mixing">
        <div className="wrap">
          <div className="head">
            <div>
              <h2><T v={t['mixing.title']} /></h2>
              <p><T v={t['mixing.sub']} /></p>
            </div>
          </div>
          <div className="rate">
            <div className="rate-left">
              <span className="rate-badge mono"><T v={t['mixing.badge']} /></span>
              <p className="price"><span className="price-fig"><T v={t['mixing.price']} /></span> <small><T v={t['mixing.unit']} /></small></p>
              <p className="rate-note"><T v={t['mixing.note']} /></p>
              <button type="button" className="btn btn-primary" data-open-request><T v={t['mixing.cta']} /></button>
              <span className="rate-mail"><T v={t['mixing.mail']} />: <a href={`mailto:${p.email}`}>{p.email}</a></span>
            </div>
            <div className="rate-right">
              <h3 className="mono"><T v={t['mixing.includedTitle']} /></h3>
              <ul className="checks">
                {content.terms.included.map((item, i) => <li key={i}><span><T v={item} /></span></li>)}
              </ul>
              <div className="rate-out">
                <b className="mono"><T v={t['mixing.excludedTitle']} /></b>
                <T v={t['mixing.excluded']} />
              </div>
            </div>
            <div className="rate-desk">
              <p className="rate-label mono"><T v={t['mixing.desk']} /></p>
              <MixDesk />
            </div>
            {mixes.length ? (
              <div className="rate-mixes">
                <p className="rate-label mono"><T v={t['mixing.listen']} /></p>
                <div className="mixes">
                  {mixes.map((m) => (
                    <button key={m.key} type="button" className="mix" data-play={m.key}>
                      <img src={`https://i.ytimg.com/vi_webp/${m.videoId}/mqdefault.webp`} alt="" width={320} height={180} loading="lazy" decoding="async" />
                      <span className="mix-text">
                        <b>{m.title}</b>
                        {m.credit ? <small>{m.credit}</small> : null}
                      </span>
                      <span className="mix-play" aria-hidden="true"><svg viewBox="0 0 16 16" fill="currentColor"><path d="M5.2 3.05v9.9c0 .55.6.88 1.05.6l7.2-4.95a.72.72 0 0 0 0-1.2l-7.2-4.95a.72.72 0 0 0-1.05.6z" /></svg></span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    ),
    faq: (
      <section className="section" id="faq" key="faq">
        <div className="wrap faq">
          <div className="head">
            <div>
              <h2><T v={t['faq.title']} /></h2>
              <p><T v={t['faq.sub']} /></p>
            </div>
          </div>
          <Faq items={content.faq} />
        </div>
      </section>
    ),
    cta: (
      <section className="section cta" id="request" key="cta">
        <div className="wrap">
          <img src={avatar} alt="" width={84} height={84} loading="lazy" decoding="async" />
          <h2><T v={t['cta.title']} /></h2>
          <p><T v={t['cta.sub']} /></p>
          <button type="button" className="btn btn-primary" data-open-request><T v={t['cta.button']} /></button>
        </div>
      </section>
    ),
  };

  const navKey: Partial<Record<SectionId, CopyKey>> = { works: 'nav.works', mixing: 'nav.mixing', faq: 'nav.faq' };
  const navTargets = visible.flatMap((s) => (navKey[s] ? [[s, navKey[s]] as [SectionId, CopyKey]] : []));

  return (
    <>
      <nav className="nav">
        <div className="wrap">
          <a className="brand" href="#top">
            <img src={p.avatar || '/avatar-192.webp'} alt="" width={36} height={36} />
            <b>{p.name}</b>
          </a>
          <div className="nav-links">
            {navTargets.filter(([s]) => visible.includes(s)).map(([s, k]) => (
              <a key={s} href={`#${s}`}><T v={t[k]} /></a>
            ))}
          </div>
          <div className="nav-tools">
            <NavTools />
            <button type="button" className="btn btn-primary" data-open-request><T v={t['nav.request']} /></button>
          </div>
        </div>
      </nav>

      <main id="top">
        <header className="hero">
          <div className="wrap">
            <div>
              <p className="hero-kicker mono"><T v={t['hero.kicker']} /></p>
              <h1 className="hero-name">
                {p.name}
                {p.kana ? <span className="kana" aria-hidden="true">{p.kana}</span> : null}
              </h1>
              <p className="hero-tag"><T v={t['hero.tag']} /></p>
              <p className="hero-sub"><T v={t['hero.sub']} /></p>
              <div className="hero-actions">
                <button type="button" className="btn btn-primary" data-open-request><T v={t['nav.request']} /></button>
                {latest ? (
                  <button type="button" className="btn btn-ghost" data-play={latest.key}>
                    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5.2 3.05v9.9c0 .55.6.88 1.05.6l7.2-4.95a.72.72 0 0 0 0-1.2l-7.2-4.95a.72.72 0 0 0-1.05.6z" /></svg>
                    <T v={t['hero.listen']} />
                  </button>
                ) : null}
              </div>
              <div className="hero-links">
                {content.links.map((s) => (
                  <a key={s.url} className="social icon-only" href={s.url} target={s.url.startsWith('mailto:') ? undefined : '_blank'} rel="noopener" aria-label={s.label} title={s.handle || s.label}>
                    <BrandIcon name={s.icon} />
                  </a>
                ))}
              </div>
            </div>
            <div className="deck" data-deck>
              <div className="vinyl" aria-hidden="true">
                <div className="vinyl-disc" />
                <div className="vinyl-label"><img src={p.avatar || '/avatar-192.webp'} alt="" width={192} height={192} /></div>
              </div>
              <div className="sleeve">
                <img src={avatar} alt={p.name} width={512} height={512} fetchPriority="high" />
                <span className="sleeve-stamp mono">{p.name}{p.kana ? ` · ${p.kana}` : ''}</span>
              </div>
              <p className="now" aria-live="polite">
                <span className="dot" />
                <span className="mono" data-now-label><T v={t['hero.idle']} /></span>
                <span className="mono" data-now-playing hidden><T v={t['hero.nowPlaying']} /></span>
                <b data-now-title />
              </p>
            </div>
          </div>
        </header>

        {tracks.some((x) => x.videoId) ? (
          <div className="ticker" aria-label="songs">
            <div className="ticker-track">
              {[0, 1].map((dup) => (
                <div className="ticker-run" key={dup} aria-hidden={dup === 1 ? true : undefined}>
                  {tracks.filter((x) => x.videoId).map((x) => (
                    <button key={x.key} type="button" className="tick" data-play={x.key} tabIndex={dup ? -1 : 0}>
                      <span className="tick-dot" aria-hidden="true">✦</span>
                      {x.title}
                      {x.credit ? <em>{x.category === 'mixing' ? ' · mix' : ` · w/ ${x.credit}`}</em> : null}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {visible.map((s) => sections[s])}
      </main>

      <footer className="foot">
        <div className="wrap">
          <div className="foot-id">
            <b>{p.name}</b>
            <span><T v={t['footer.line']} /> · {new Date().getFullYear()}</span>
          </div>
          <div className="socials">
            {content.links.map((s) => (
              <a key={s.url} className="social" href={s.url} target={s.url.startsWith('mailto:') ? undefined : '_blank'} rel="noopener">
                <BrandIcon name={s.icon} />
                {s.handle || s.label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      <RequestDialog
        email={p.email}
        labels={{
          title: t['request.title'], lead: t['request.lead'], name: t['request.name'], namePh: t['request.namePh'],
          contact: t['request.contact'], contactPh: t['request.contactPh'], deadline: t['request.deadline'],
          deadlinePh: t['request.deadlinePh'], refs: t['request.refs'], refsPh: t['request.refsPh'], brief: t['request.brief'],
          briefPh: t['request.briefPh'], send: t['request.send'], note: t['request.note'], close: t['request.close'],
        }}
      />
    </>
  );
}
