import * as React from "react";
import type { HeadFC, PageProps } from "gatsby";
import postsData from "../entries/whatdayisit";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import styled, { keyframes, css } from "styled-components";

const PLUM = "#e48e1b";
const NAV_OFFSET = 72; // sticky nav height: 8px + 40px strip, with room for the book's label underneath
const HEADER_CLOSED = 150; // px: collapsed height of the intro panel on mobile
const BOX = 30; // preview width in px
const HALF = 13; // previews rendered on each side of the camera box

const posts = postsData.posts; // oldest -> newest, no .reverse()
const clamp = (n: number) => Math.min(posts.length - 1, Math.max(0, n));

// measure before paint on the client; plain effect during SSR
const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const firstImage = (html: string) =>
  html.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];

const plainText = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const previews = posts.map((p) => ({
  img: firstImage(p.post),
  text: plainText(p.post),
}));

// three pages flip left -> right over the spine, staggered so one is always mid-flip.
// The last one listed lands on top. Cycle length lives in the BookButton CSS (2.4s).
const PAGE_DELAYS = ["-6s", "2.8s", "5s"];

const BookIcon = () => (
  <svg
    width="73"
    height="56"
    viewBox="0 0 26 20"
    fill="none"
    stroke="currentColor"
    opacity="0.7"
    strokeWidth="0.7"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M13 4C10.5 2.2 6.5 1.6 2 2v14c4.5-.4 8.5.2 11 2 2.5-1.8 6.5-2.4 11-2V2c-4.5-.4-8.5.2-11 2z" />
    <path d="M13 4v14" />
    {PAGE_DELAYS.map((delay) => (
      <g key={delay} className="book-page" style={{ animationDelay: delay }}>
        <path
          d="M13 4.6C15.4 3 19.2 2.5 23.2 2.9V15.2c-4-.3-7.8.2-10.2 1.9z"
          fill="#fff"
          strokeWidth="0.5"
        />
      </g>
    ))}
  </svg>
);

const fadeIn = keyframes`from { opacity: 0.35; } to { opacity: 1; }`;

// A page starts on the left (mirrored), flips over the spine, rests on the right, then fades.
// scaleX follows cos(angle) so the flip looks round; the skew lifts the free edge mid-flip.
const flip = keyframes`
  0%   { opacity: 0; transform: scaleX(-1) skewY(0deg); }
  6%   { opacity: 1; transform: scaleX(-1) skewY(0deg); }
  18%  { transform: scaleX(-0.71) skewY(-5deg); }
  30%  { transform: scaleX(0) skewY(-8deg); }
  42%  { transform: scaleX(0.71) skewY(-5deg); }
  54%  { opacity: 1; transform: scaleX(1) skewY(0deg); }
  72%  { opacity: 1; transform: scaleX(1) skewY(0deg); }
  84%  { opacity: 0; transform: scaleX(1) skewY(0deg); }
  100% { opacity: 0; transform: scaleX(-1) skewY(0deg); }
`;

const JournalNav = styled.nav`
  --w: ${BOX}px;
  /* visible window: as wide as the post column (the nav's parent), capped at the number of rendered boxes.
     The % resolves against the nav at each place --view is used, so the strip can never outgrow its column. */
  --view: min(100%, ${(2 * HALF + 1) * BOX}px);

  position: sticky;
  top: 0;
  z-index: 50;
  height: ${NAV_OFFSET}px;
  padding-top: 8px; /* strip sits at 8-48px; the book's label hangs below it */
  box-sizing: border-box;
  background: #fff;
  color: ${PLUM};
  font-family: sans-serif;
  pointer-events: none;
`;

const whenOpen = (rules: ReturnType<typeof css>) => css`
  ${JournalNav}[data-open="true"] & {
    ${rules}
  }
  ${JournalNav}:has([role="tab"]:focus-visible) & {
    ${rules}
  }
  @media (hover: hover) {
    ${JournalNav}:hover & {
      ${rules}
    }
  }
`;

const Strip = styled.div`
  position: relative;
  z-index: 1;
  width: var(--view);
  height: 40px;
  overflow: hidden;
  opacity: 0.6;
  cursor: grab;
  user-select: none;
  touch-action: pan-y; /* horizontal drags are ours, vertical still scrolls */
  pointer-events: auto;
  transition: opacity 0.15s ease;
  /* fade the edges to hint that the strip continues; the fades shrink to 0 at the ends of the list */
  -webkit-mask-image: linear-gradient(
    90deg,
    transparent,
    #000 var(--fade-l, 12%),
    #000 calc(100% - var(--fade-r, 12%)),
    transparent
  );
  mask-image: linear-gradient(
    90deg,
    transparent,
    #000 var(--fade-l, 12%),
    #000 calc(100% - var(--fade-r, 12%)),
    transparent
  );

  &[data-dragging="true"] {
    cursor: grabbing;
  }
  ${whenOpen(css`
    opacity: 1;
  `)}
`;

const BookButton = styled.button`
  position: absolute;
  top: 0; /* full nav height: icon on top, label underneath */
  left: calc(var(--view) / 2); /* centered on the strip */
  transform: translateX(-50%);
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  box-sizing: border-box;
  max-width: 100%;
  height: 100%;
  padding: 0 12px;
  overflow: hidden;
  border: 0;
  background: rgba(
    255,
    255,
    255,
    0.4
  ); /* keeps the label legible over the previews */
  color: inherit;
  font: inherit;
  font-size: 10px;
  line-height: 1.2;
  text-align: center;
  letter-spacing: 0.02em;
  white-space: nowrap;
  cursor: grab;
  pointer-events: auto;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;

  .book-page {
    opacity: 0; /* with no animation (reduced motion) this is just the static book */
    transform-box: view-box;
    transform-origin: 13px 10px; /* the spine, in the icon's own coordinates */
    animation: ${flip} 2.4s linear infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .book-page {
      animation: none;
    }
  }

  ${whenOpen(css`
    z-index: 0;
    opacity: 0;
  `)}/* drops behind the strip */
`;

const Reel = styled.div`
  position: absolute;
  top: 0;
  left: 50%;
  display: flex;
  margin-left: ${-(HALF + 0.5) * BOX}px; /* centers the camera box */
`;

const Frame = styled.div`
  position: absolute;
  top: 0;
  left: 50%;
  width: var(--w);
  height: 40px;
  box-sizing: border-box;
  /* horizontal position is set inline: it slides off-center near the ends of the list */
  border: 1.5px solid ${PLUM};
  border-radius: 2px;
  background: rgba(228, 142, 27, 0.14);
  pointer-events: none;

  /* keyboard focus: the current tab is always under the frame, so the frame shows it */
  ${Strip}:has([role="tab"]:focus-visible) & {
    border-width: 3px;
  }
`;

const Preview = styled.button`
  flex: 0 0 var(--w);
  height: 40px;
  box-sizing: border-box;
  padding: 0;
  overflow: hidden;
  border: 0;
  background: #f3eef0;
  outline: 1px solid rgba(228, 142, 27, 0.18);
  outline-offset: -1px;
  color: inherit;
  text-align: left;
  cursor: inherit;

  &:focus-visible {
    outline: 1px solid rgba(228, 142, 27, 0.18);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
    -webkit-user-drag: none;
  }
  span {
    display: block;
    padding: 2px;
    font: 4px/1.25 serif;
    color: #000;
    word-break: break-all;
  }
`;

const Caption = styled.div`
  position: absolute; /* drops below the bar only while open */
  top: 100%;
  left: 0;
  max-width: var(--view);
  overflow: hidden;
  background: #fff;
  font-size: 12px;
  letter-spacing: 0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;

  ${whenOpen(css`
    opacity: 1;
  `)}
`;

const pageStyles = {
  backgroundColor: "#ffffff",
  color: "#000000",
  fontFamily: '"Lora", Georgia, serif',
  margin: 0,
  padding: 0,
};

const headerDivStyles = {
  display: "flex",
  flexDirection: "column",
  fontSize: "16px",
  letterSpacing: "0.9px",
  lineHeight: 1,
};

const PageContainer = styled.div`
  display: flex;
  flex-direction: row-reverse;
  justify-content: space-between;
  margin: 0 40px 0 40px;

  @media (max-width: 700px) {
    max-width: 100vw;
    overflow-x: clip; /* clip, not hidden: hidden makes this a scroll container and breaks the sticky nav */
    flex-direction: column;
    margin: 0;
    justify-content: space-between;
  }
`;

const Header = styled.div`
  color: #e48e1b;
  font-family: serif;
  font-size: 14px;
  padding: 15px 25px;
  height: calc(100vh - 100px);
  max-width: 310px;
  overflow-y: scroll;
  line-height: 1.2;
  border: 1px rgba(255, 115, 0, 0.27) solid;

  position: sticky;
  top: 0;

  @media (max-width: 700px) {
    position: absolute; /* floats over the page, so opening it never pushes content down */
    top: 0;
    left: 0;
    right: 0;
    z-index: 200; /* above the sticky nav and the posts */
    box-sizing: border-box;
    width: auto;
    height: auto;
    max-width: unset;
    max-height: var(
      --hdr-max,
      ${HEADER_CLOSED}px
    ); /* set inline: collapsed height, or the full height when open */
    overflow: hidden; /* clips the intro while it's closed */
    padding: 15px;
    line-height: 1.1;

    background-color: #ffffff;
    transition:
      max-height 0.3s ease,
      box-shadow 0.3s ease;
    border: 1px rgba(255, 115, 0, 0.27) solid;

    &[data-open="true"] {
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.14);
      border: 1px #e48e1b solid;
    }

    /* fades the clipped text out above the arrow */
    &::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 64px;
      background: linear-gradient(0deg, #fff 35%, rgba(255, 255, 255, 0));

      pointer-events: none;
      transition: opacity 0.2s ease;
    }
    &[data-open="true"]::after {
      opacity: 0;
    }
  }

  ::-webkit-scrollbar {
    display: none;
  }
`;

/* holds the collapsed space in the page flow on mobile; the open panel overlays instead */
const HeaderSlot = styled.div`
  @media (max-width: 700px) {
    position: relative;
    height: ${HEADER_CLOSED}px;
    margin: 20px 20px 10px;
  }
  margin: 20px;
`;

const HeaderToggle = styled.button`
  display: none; /* desktop keeps the sticky sidebar, no toggle */

  @media (max-width: 700px) {
    position: absolute;
    left: 50%;
    bottom: 8px;
    z-index: 1; /* above the fade */
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 40px;
    padding: 0;
    border: 0;
    background: none;
    color: ${PLUM};
    transform: translateX(-50%);
    cursor: pointer;

    svg {
      transition: transform 0.3s ease;
    }
    &[aria-expanded="true"] svg {
      transform: rotate(180deg);
    }
  }
`;

const PostDiv = styled.div`
  margin-bottom: 20px;
  line-height: 1.4;
  font-size: 16px;
  padding-bottom: 40px;
  scroll-margin-top: ${NAV_OFFSET}px;
  animation: ${fadeIn} 0.18s ease-out;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  @media (max-width: 700px) {
    padding-bottom: 20px;
  }
`;

const PostContainer = styled.div`
  width: 55%;
  min-width: 100px;
  margin: 40px 40px 40px 40px;

  @media (max-width: 700px) {
    margin: 0px 30px 20px 30px;
    max-width: unset;
    width: auto;
  }
`;

const DividerDiv = styled.div`
  width: 100%;
  overflow: hidden;
  display: block;
  font-size: 15px;
  white-space: nowrap;
  font-family: Georgia, serif;
`;

const TopLinksDiv = styled.div`
  display: flex;
  justify-content: space-between;
  a {
    text-decoration: none;
    color: #e48e1b;
    border: 1px solid #e48e1b;
    border-radius: 50%;
    padding: 2px 5px;
  }

  a:hover {
    background-color: #e48e1b;
    color: #fff;
  }
`;

const char =
  "=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=";

const IndexPage: React.FC<PageProps> = () => {
  // This function will be triggered when the mouse pointer is over the box
  const boxMouseOverHandler = (event: React.MouseEvent<HTMLDivElement>) => {
    const box: HTMLDivElement = event.currentTarget;
    box.style.height = "70px";
    box.style.width = "250px";
  };
  // This function will be triggered when the mouse pointer is moving out the box
  const boxMouseOutHandler = (event: React.MouseEvent<HTMLDivElement>) => {
    const box: HTMLDivElement = event.currentTarget;
    box.style.height = "20px";
    box.style.width = "70px";
  };

  // const reverseChronPosts = postsData.posts.reverse();

  const last = posts.length - 1;
  const [index, setIndex] = useState(last); // start on the newest post
  const [pinned, setPinned] = useState(false); // tap-to-open for touch screens
  const [dragging, setDragging] = useState(false);
  const [warm, setWarm] = useState(false); // load thumbnails after first open
  const [frac, setFrac] = useState(0); // -0.5..0.5 boxes of in-between drag offset
  const [viewW, setViewW] = useState((2 * HALF + 1) * BOX); // measured width of the strip

  const postRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x0: number; i0: number; moved: boolean } | null>(
    null,
  );
  const didDrag = useRef(false);
  const focusAfterRender = useRef(false);

  // mobile intro panel: collapsed with an arrow, opens over the page, tap inside to close
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerOpen, setHeaderOpen] = useState(false);
  const [headerFullH, setHeaderFullH] = useState(0); // full height, measured when opening

  const toggleHeader = (e: React.MouseEvent) => {
    e.stopPropagation(); // the panel's own tap-to-close must not also fire
    if (!headerOpen && headerRef.current)
      setHeaderFullH(headerRef.current.scrollHeight);
    setHeaderOpen((o) => !o);
  };

  // measure the strip so the camera knows when it has reached either end of the list
  useIsoLayoutEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // touch screens: tapping the book pins the strip open, tapping anywhere else closes it
  useEffect(() => {
    if (!pinned) return;
    const close = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setPinned(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [pinned]);

  // the strip is visible from the start, so load preview images a moment
  // after the page settles (or on first hover) instead of competing with the post
  useEffect(() => {
    const t = setTimeout(() => setWarm(true), 1500);
    return () => clearTimeout(t);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragRef.current = { x0: e.clientX, i0: index, moved: false };
    didDrag.current = false;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.x0;
    if (!d.moved) {
      if (Math.abs(dx) < 4) return; // below this it's still a click
      d.moved = true;
      didDrag.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setPinned(true);
      setDragging(true);
    }
    const pos = clamp(d.i0 + dx / BOX); // drag right = later posts, like a slider
    const i = Math.round(pos);
    setIndex(i);
    setFrac(pos - i);
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
    setFrac(0); // reel settles with a short transition
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      PageDown: 10,
      PageUp: -10,
    };
    let next: number;
    if (e.key in steps) next = clamp(index + steps[e.key]);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    focusAfterRender.current = true;
    setIndex(next);
  };

  // keep keyboard focus on the new current tab after the reel re-renders
  useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current = false;
    document.getElementById(`tab-${index}`)?.focus({ preventScroll: true });
  }, [index]);

  ////

  // arrow keys flip pages anywhere on the page
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('[role="tablist"]')) return; // strip handles its own
      if (e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (e.key === "ArrowRight") setIndex((i) => Math.min(last, i + 1));
      if (e.key === "Escape") {
        setPinned(false);
        setHeaderOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // permalinks: /#12 opens the 12th post (position from the oldest, so links stay stable)
  useEffect(() => {
    const n = parseInt(window.location.hash.slice(1), 10);
    if (n >= 1 && n <= posts.length) setIndex(n - 1);
  }, []);
  useEffect(() => {
    window.history.replaceState(
      null,
      "",
      index === last ? window.location.pathname : `#${index + 1}`,
    );
  }, [index]);

  // if you're scrolled deep into a long post, flipping lands at the new post's top
  useEffect(() => {
    const el = postRef.current;
    if (el && el.getBoundingClientRect().top < NAV_OFFSET)
      el.scrollIntoView({ block: "start" });
  }, [index]);

  // --- camera: everything below is measured in "boxes" ---
  const V = viewW / BOX; // how many boxes fit in the strip
  const pos = index + frac; // where the frame really is
  const lo = V / 2 - 0.5; // furthest left the camera may go
  const hi = last + 0.5 - V / 2; // furthest right
  const cam = lo > hi ? last / 2 : Math.min(hi, Math.max(lo, pos)); // short list: center it
  const c = Math.round(cam); // box the reel is built around
  const fadeL = Math.min(1, Math.max(0, cam - lo)) * 12; // edge fades shrink to 0 at the ends
  const fadeR = Math.min(1, Math.max(0, hi - cam)) * 12;
  const settle = dragging ? "none" : "transform 0.15s ease-out";

  const links = (
    <TopLinksDiv>
      <a href="/paintingsxpoem">paintings x poem</a>
      <a
        target="_blank"
        href="http://docs.google.com/gview?url=https://raw.githubusercontent.com/AdiBale/adibale-site/main/src/entries/addisonCV_1.pdf"
      >
        CV
      </a>
    </TopLinksDiv>
  );
  const intro = (
    <div>
      Welcome ✎ <br />
      this site is a record of art & writing by....... Addison Bale (me) :]
      <br />
      <br />
      Here is where I update : b. 1994 in NYC and in NYC still, readingpoetry
      aloud, to myself, and in the studio where people visit and I am painting.
      <br />
      <br />
      More and more so, the act of painting is a way to generate a sonnet or 2.
      I do it to paint it, and thereby, roleplay a monkish scribe in the cove,
      transcribing my own poems or half-poems in progress.
      <br />
      <br />
      So much life comes through it: I don't discern the good from the bad of
      the poem/good from the bad of the painting. I mean, subject to subject,
      style to style. Art here is not concerned with style. I like it to be
      indefinite, because that's how it feels to me: uncertain but ongoing. It's
      a way to be translating between the languages always, and I mean that
      literally. (I also translate.) Spanish is gonna just slip in here from
      time to time. Mb french too, mb chinese if I keep it up. Mb tagalog if I
      start, mb arabic if I start. Mb portuguese I would like, one day.
      <br />
      <br />
      <a href="mailto:sayhey.adi@gmail.com">sayhey.adi@gmail.com</a>
      <br />
      <a target="_blank" href="https://www.instagram.com/addison_bale/">
        @addison_bale
      </a>
      <br />
      <br />
      -=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-
      <br />
      <br />
      "All of my father's friends were hunters and he loved them dearly. He was
      the first to put a rifle in my hand, when I was fifteen, and he taught me
      how to pull the trigger. I shot a stone and the bird flew away. Why should
      poets kills birds? Poets should kill cement." -{" "}
      <i>Descent into the Water: Palestinian Notes from Arab Exile, </i>
      Mu'in Basisu (trans. Saleh Omar)
      <br />
      <br />
      “If painting has the built-in ability to reinvent itself. If it is like
      yogurt then let’s pass on the culture. Nature is digital.”{" "}
      <i>- Notes from the Woodshed, Jack Whitten</i>
    </div>
  );

  return (
    <main style={pageStyles}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        html { background-color: ${pageStyles.backgroundColor}; } @import url('https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400..700;1,400..700&display=swap');
      `,
        }}
      />
      <PageContainer>
        <HeaderSlot style={headerDivStyles}>
          <Header
            id="site-intro"
            ref={headerRef}
            data-open={headerOpen}
            style={
              {
                "--hdr-max": `${headerOpen ? headerFullH : HEADER_CLOSED}px`,
              } as React.CSSProperties
            }
            onClick={() => {
              if (headerOpen) setHeaderOpen(false);
            }}
          >
            <div>
              {links}
              <br></br>
              {intro}
              <br></br>
            </div>

            <HeaderToggle
              type="button"
              aria-expanded={headerOpen}
              aria-controls="site-intro"
              aria-label={headerOpen ? "Collapse intro" : "Read the intro"}
              onClick={toggleHeader}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 9l7 7 7-7" />
              </svg>
            </HeaderToggle>
          </Header>
        </HeaderSlot>
        <PostContainer>
          <JournalNav
            ref={navRef}
            data-open={pinned || dragging}
            onPointerEnter={() => setWarm(true)}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <BookButton
              type="button"
              aria-expanded={pinned}
              onClick={() => setPinned((p) => !p)}
            >
              <BookIcon />
              click and drag to flip through the pages
            </BookButton>

            <Strip
              ref={stripRef}
              role="tablist"
              aria-label="Journal entries"
              data-dragging={dragging}
              style={
                {
                  "--fade-l": `${fadeL}%`,
                  "--fade-r": `${fadeR}%`,
                } as React.CSSProperties
              }
              onKeyDown={onKeyDown}
            >
              <Reel
                style={{
                  transform: `translateX(${-(cam - c) * BOX}px)`,
                  transition: settle,
                }}
              >
                {Array.from({ length: 2 * HALF + 1 }, (_, s) => {
                  const i = c + s - HALF;
                  if (i < 0 || i > last)
                    return (
                      <span key={`gap${i}`} style={{ flex: "0 0 var(--w)" }} />
                    );
                  const p = previews[i];
                  return (
                    <Preview
                      key={i}
                      id={`tab-${i}`}
                      type="button"
                      role="tab"
                      tabIndex={i === index ? 0 : -1}
                      aria-selected={i === index}
                      aria-controls="journal-panel"
                      aria-label={`${i + 1} of ${posts.length}: ${p.text.slice(0, 40)}`}
                      onClick={() => {
                        if (!didDrag.current) setIndex(i);
                      }}
                    >
                      {p.img && warm ? (
                        <img
                          src={p.img}
                          alt=""
                          draggable={false}
                          decoding="async"
                        />
                      ) : (
                        <span>{p.text.slice(0, 120)}</span>
                      )}
                    </Preview>
                  );
                })}
              </Reel>
              <Frame
                style={{
                  transform: `translateX(calc(-50% + ${(pos - cam) * BOX}px))`,
                  transition: settle,
                }}
              />
            </Strip>

            <Caption aria-hidden="true">
              {index + 1} / {posts.length} · {previews[index].text.slice(0, 48)}
            </Caption>
          </JournalNav>

          <PostDiv
            key={index}
            ref={postRef}
            role="tabpanel"
            id="journal-panel"
            aria-labelledby={`tab-${index}`}
          >
            <DividerDiv>{char}</DividerDiv>
            <p dangerouslySetInnerHTML={{ __html: posts[index].post }} />
            <DividerDiv>{char}</DividerDiv>
          </PostDiv>
        </PostContainer>
      </PageContainer>
    </main>
  );
};

export default IndexPage;

export const Head: HeadFC = () => <title>Addison Bale</title>;
