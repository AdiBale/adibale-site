import React, { useEffect, useRef } from "react";
import "../css/paintingsxpoem.css"; // Make sure to create this CSS file for styling

const PAINTING =
  "https://res.cloudinary.com/dgjci1qri/image/upload/v1795903742/poemforJack_upgz9s.jpg";
const POEM =
  "https://res.cloudinary.com/dgjci1qri/image/upload/v1795903751/natureIsDigital_px3muy.jpg";

const LENS = 200; // lens size in px
const ZOOM = 4;
const FINGER_GAP = 28; // touch only: space between the fingertip and the lens, so the finger doesn't cover it

const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));

const PaintingsXPoem: React.FC = () => {
  const imgRef = useRef<HTMLImageElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const active = useRef(false); // is the lens showing?
  const touch = useRef(false); // touch / pen, as opposed to a mouse
  const latest = useRef({ x: 0, y: 0 }); // newest pointer position (viewport coordinates)
  const frame = useRef(0); // pending animation frame

  // The lens is moved by writing straight to its style, once per frame.
  // No React state, so dragging never triggers a re-render and stays smooth.
  const draw = () => {
    frame.current = 0;
    const img = imgRef.current;
    const lens = lensRef.current;
    if (!img || !lens || !active.current) return;

    const rect = img.getBoundingClientRect();
    const x = clamp(latest.current.x - rect.left, 0, rect.width); // pointer position inside the image
    const y = clamp(latest.current.y - rect.top, 0, rect.height);

    // mouse: lens centered right on the cursor
    let lx = x - LENS / 2;
    let ly = y - LENS / 2;

    // touch: a loupe floating above the fingertip, still showing the spot under the finger
    if (touch.current) {
      ly = y - LENS - FINGER_GAP;
      if (rect.top + ly < 8) ly = y + FINGER_GAP; // no room above: drop below the finger instead
      const vw = document.documentElement.clientWidth;
      lx = clamp(lx, 8 - rect.left, vw - rect.left - LENS - 8); // keep it on screen
    }

    lens.style.transform = `translate3d(${img.offsetLeft + lx}px, ${img.offsetTop + ly}px, 0)`;
    // zoomed copy of the image, shifted so the point under the pointer sits at the lens center
    lens.style.backgroundSize = `${rect.width * ZOOM}px ${rect.height * ZOOM}px`;
    lens.style.backgroundPosition = `${LENS / 2 - x * ZOOM}px ${LENS / 2 - y * ZOOM}px`;
    lens.style.opacity = "1";
  };

  const track = (e: React.PointerEvent) => {
    touch.current = e.pointerType !== "mouse";
    latest.current = { x: e.clientX, y: e.clientY };
    if (!frame.current) frame.current = requestAnimationFrame(draw);
  };

  const show = (e: React.PointerEvent) => {
    active.current = true;
    track(e);
  };

  const hide = () => {
    active.current = false;
    if (lensRef.current) lensRef.current.style.opacity = "0";
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return (
    <div className="page-container">
      <div className="topButtons">
        <a className="backButton" href="/">
          {" "}
          {`< back`}{" "}
        </a>
        <a
          className="backButton"
          target="_blank"
          rel="noopener noreferrer"
          href="https://drive.google.com/file/d/19DW4n1zXB8bpoxmXxGnzcyDPX-46aACr/view?usp=drive_web"
        >
          {" "}
          {`portfolio of recent paintings`}{" "}
        </a>
      </div>
      <div className="image-container" style={{ position: "relative" }}>
        <img
          ref={imgRef}
          src={PAINTING}
          alt="Artwork"
          draggable={false}
          // mouse: hover to magnify. touch/pen: press and drag.
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") show(e);
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse")
              e.currentTarget.setPointerCapture(e.pointerId);
            show(e);
          }}
          onPointerMove={(e) => {
            if (active.current) track(e);
          }}
          onPointerUp={(e) => {
            if (e.pointerType !== "mouse") hide();
          }}
          onPointerCancel={hide}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") hide();
          }}
          onContextMenu={(e) => {
            if (touch.current) e.preventDefault();
          }} // no long-press save menu while exploring
          style={{
            touchAction: "none", // dragging on the painting moves the lens instead of scrolling the page
            userSelect: "none",
            WebkitUserSelect: "none",
            WebkitTouchCallout: "none",
          }}
        />
        <div
          ref={lensRef}
          className="magnifier"
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: LENS,
            height: LENS,
            pointerEvents: "none",
            opacity: 0,
            transition: "opacity 0.12s ease",
            willChange: "transform",
            backgroundImage: `url("${PAINTING}")`,
            backgroundRepeat: "no-repeat",
          }}
        />
      </div>
      <div className="caption">
        <p>
          "Revision is natural & nature is digital (Jack Whitten)"
          <br />
          Acrylic, vellum, paper towel, and oil on linen
          <br />
          13 x 54 in.
          <br />
          2025
        </p>
      </div>
      <div className="poem-container">
        <img src={POEM} alt="image of a poem" />
      </div>
    </div>
  );
};

export default PaintingsXPoem;
