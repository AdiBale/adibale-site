import React, { useState } from 'react';
import './paintingsxpoem.css'; // Make sure to create this CSS file for styling
import * as painting from '../images/poemforJack.jpg'; // Replace with your image path
import * as poem from '../images/natureIsDigital.jpg';

const LENS_SIZE = 200;
const ZOOM = 4;

type Lens = {
    left: number; top: number;      // box position inside the container
    bgW: number; bgH: number;       // size of the zoomed background
    bgX: number; bgY: number;       // offset of the zoomed background
};

const PaintingsXPoem: React.FC = () => {
    const [lens, setLens] = useState<Lens | null>(null);

    const handleMouseMove = (e: React.MouseEvent<HTMLImageElement>) => {
        const img = e.currentTarget;
        const rect = img.getBoundingClientRect();
        const x = e.clientX - rect.left;   // cursor position inside the image
        const y = e.clientY - rect.top;

        setLens({
            // centered on the cursor
            left: img.offsetLeft + x - LENS_SIZE / 2,
            top: img.offsetTop + y - LENS_SIZE / 2,
            // zoomed copy, shifted so the point under the cursor sits at the box center
            bgW: rect.width * ZOOM,
            bgH: rect.height * ZOOM,
            bgX: LENS_SIZE / 2 - x * ZOOM,
            bgY: LENS_SIZE / 2 - y * ZOOM,
        });
    };

    return (
        <div className="page-container">
            <a className="backButton" href="/"> {`< Back`} </a>
            <div className="image-container" style={{ position: 'relative' }}>
                <img
                    src={painting.default}
                    alt="Artwork"
                    onMouseMove={handleMouseMove}
                    onMouseLeave={() => setLens(null)}
                />
                {lens && (
                    <div
                        className="magnifier"
                        style={{
                            position: 'absolute',
                            pointerEvents: 'none',
                            left: lens.left,
                            top: lens.top,
                            width: LENS_SIZE,
                            height: LENS_SIZE,
                            backgroundImage: `url("https://res.cloudinary.com/dgjci1qri/image/upload/v1795903742/poemforJack_upgz9s.jpg")`,
                            backgroundRepeat: 'no-repeat',
                            backgroundSize: `${lens.bgW}px ${lens.bgH}px`,
                            backgroundPosition: `${lens.bgX}px ${lens.bgY}px`,
                        }}
                    />
                )}
            </div>
            <div className="caption">
                <p>"Revision is natural & nature is digital (Jack Whitten)"
                <br />Acrylic, vellum, paper towel, and oil on linen<br />
                13 x 54 in.<br />
                2025</p>
            </div>
            <div className="poem-container">
                <img src="https://res.cloudinary.com/dgjci1qri/image/upload/v1795903751/natureIsDigital_px3muy.jpg" alt="image of a poem" />
            </div>
        </div>
    );
};

export default PaintingsXPoem;