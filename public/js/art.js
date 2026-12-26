// Ilustraciones de la interfaz en SVG: ornamento fileteado porteño y los personajes.

// Voluta con hojas de acanto al estilo del fileteado porteño (se espeja con CSS para el otro lado).
const STEM = 'M218 52 C180 52 160 24 126 26 C92 28 78 62 104 72 C124 80 136 58 120 50 C110 45 100 54 108 60';
const CURL = 'M172 54 C162 76 138 88 118 86 C102 84 96 72 108 68';
const leaf = (d, fill, vein) => `
  <path d="${d}" fill="url(#${fill})" stroke="#140c06" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="${vein}" fill="none" stroke="#140c06" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>`;

export const FILETE = `<svg class="filete" viewBox="0 0 230 100" aria-hidden="true">
  <defs>
    <linearGradient id="fv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".45" stop-color="#3fbf7f"/><stop offset="1" stop-color="#0d5a37"/></linearGradient>
    <linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd9b0"/><stop offset=".45" stop-color="#e2343f"/><stop offset="1" stop-color="#6e0d18"/></linearGradient>
    <linearGradient id="fc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eefaff"/><stop offset=".45" stop-color="#5ec4f0"/><stop offset="1" stop-color="#1b5f8c"/></linearGradient>
  </defs>
  ${leaf('M168 40 C160 18 176 6 198 8 C192 22 184 34 168 40 Z', 'fv', 'M170 38 C176 26 184 16 194 10')}
  ${leaf('M140 30 C124 16 130 2 152 3 C154 15 150 25 140 30 Z', 'fr', 'M141 28 C142 18 146 9 150 5')}
  ${leaf('M150 62 C150 82 168 94 188 90 C182 76 170 66 150 62 Z', 'fc', 'M153 64 C162 74 172 82 184 88')}
  <g fill="none" stroke-linecap="round">
    <path d="${STEM}" stroke="#140c06" stroke-width="11"/>
    <path d="${CURL}" stroke="#140c06" stroke-width="9"/>
    <path d="${STEM}" stroke="#f2b632" stroke-width="6.5"/>
    <path d="${CURL}" stroke="#e2343f" stroke-width="4.5"/>
    <path d="${STEM}" stroke="#fff3c9" stroke-width="1.6" transform="translate(-1.2 -1.6)"/>
  </g>
  <circle cx="108" cy="60" r="5" fill="#e2343f" stroke="#140c06" stroke-width="2.4"/>
  <circle cx="108" cy="68" r="0" />
  <g fill="#f6ead2" stroke="#140c06" stroke-width="1.6">
    <circle cx="208" cy="40" r="3.2"/><circle cx="214" cy="64" r="2.6"/><circle cx="92" cy="40" r="2.6"/>
  </g>
</svg>`;

// Juan Fossaroli como cronista de boxes, rubio (dibujo genérico, sólo un homenaje: no es su cara).
// Lleva xmlns para poder usarlo también como imagen dentro de la carrera.
export const FOSSAROLI_FACE = `<svg xmlns="http://www.w3.org/2000/svg" class="face" viewBox="0 0 120 120" aria-hidden="true">
  <path d="M8 120 C12 94 34 84 60 84 C86 84 108 94 112 120 Z" fill="#24364f"/>
  <path d="M48 84 L60 100 L72 84 Z" fill="#f2f2f2"/>
  <path d="M46 86 L56 120 M74 86 L64 120" stroke="#d7263d" stroke-width="3"/>
  <rect x="50" y="104" width="20" height="13" rx="2" fill="#f6ead2" stroke="#140c06" stroke-width="1.2"/>
  <text x="60" y="113.5" font-size="5.6" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" fill="#140c06">PRENSA</text>
  <rect x="51" y="70" width="18" height="17" rx="4" fill="#e3b089"/>
  <ellipse cx="38" cy="55" rx="4" ry="6" fill="#dca57d"/><ellipse cx="82" cy="55" rx="4" ry="6" fill="#dca57d"/>
  <ellipse cx="60" cy="53" rx="22" ry="26" fill="#ebbd96"/>
  <path d="M37 50 C33 27 47 16 62 17 C79 17 89 27 85 50 C82 40 76 34 66 33 C70 30 64 28 58 31 C50 33 42 39 37 50 Z" fill="#d9a441"/>
  <path d="M44 34 C50 24 62 21 74 24 C66 24 58 26 52 31 Z M66 22 C74 22 81 27 83 36 C79 30 73 26 66 22 Z" fill="#f3d27e"/>
  <path d="M40 44 C42 36 48 31 56 29" stroke="#b57f28" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <path d="M46 46 Q51 43 56 46 M64 46 Q69 43 74 46" stroke="#a87a34" stroke-width="2" fill="none" stroke-linecap="round"/>
  <ellipse cx="51" cy="52" rx="2.4" ry="2.8" fill="#1c1410"/><ellipse cx="69" cy="52" rx="2.4" ry="2.8" fill="#1c1410"/>
  <path d="M60 54 L58 62 L62 62" stroke="#b9805a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M50 67 Q60 75 70 67" stroke="#7a3b2a" stroke-width="2.4" fill="#fff" stroke-linejoin="round"/>
  <path d="M35 50 C34 18 86 18 85 50" stroke="#1d1d1d" stroke-width="5" fill="none"/>
  <rect x="30" y="44" width="10" height="19" rx="4" fill="#2d2d2d"/><rect x="80" y="44" width="10" height="19" rx="4" fill="#2d2d2d"/>
  <path d="M36 61 Q40 75 53 73" stroke="#1d1d1d" stroke-width="3" fill="none" stroke-linecap="round"/>
  <circle cx="55" cy="73" r="3.6" fill="#111"/>
</svg>`;

// El Bocha, de La Banda del Caño de Escape: piluso, anteojos negros, bigote y bufanda a cuadros.
export const BOCHA_FACE = `<svg class="face" viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <pattern id="cuadros" width="10" height="10" patternUnits="userSpaceOnUse">
      <rect width="10" height="10" fill="#f6ead2"/><rect width="5" height="5" fill="#141414"/><rect x="5" y="5" width="5" height="5" fill="#141414"/>
    </pattern>
  </defs>
  <path d="M4 120 C8 92 32 82 60 82 C88 82 112 92 116 120 Z" fill="#1f1f1f"/>
  <path d="M30 88 C44 98 76 98 90 88 L92 100 C76 110 44 110 28 100 Z" fill="url(#cuadros)" stroke="#140c06" stroke-width="2"/>
  <path d="M70 100 L78 120 L90 118 L80 98 Z" fill="url(#cuadros)" stroke="#140c06" stroke-width="2"/>
  <path d="M46 84 Q60 92 74 84" stroke="#f2b632" stroke-width="2.4" fill="none"/>
  <ellipse cx="34" cy="56" rx="5" ry="7" fill="#c98d68"/><ellipse cx="86" cy="56" rx="5" ry="7" fill="#c98d68"/>
  <ellipse cx="60" cy="56" rx="27" ry="28" fill="#d79c76"/>
  <path d="M40 66 C44 80 76 80 80 66 C76 74 44 74 40 66 Z" fill="#b57c5c" opacity=".55"/>
  <path d="M26 40 C26 24 42 14 60 14 C78 14 94 24 94 40 Z" fill="#efe3c4" stroke="#140c06" stroke-width="2"/>
  <path d="M18 42 C30 36 90 36 102 42 C100 47 20 47 18 42 Z" fill="#efe3c4" stroke="#140c06" stroke-width="2"/>
  <path d="M27 36 C40 32 80 32 93 36 L93 40 C80 36 40 36 27 40 Z" fill="#d7263d"/>
  <rect x="36" y="48" width="20" height="11" rx="4" fill="#111"/><rect x="64" y="48" width="20" height="11" rx="4" fill="#111"/>
  <path d="M56 52 H64" stroke="#111" stroke-width="2.5"/>
  <path d="M40 50 L46 50" stroke="#555" stroke-width="1.5" stroke-linecap="round"/><path d="M68 50 L74 50" stroke="#555" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M60 58 C57 62 56 65 60 66 C64 65 63 62 60 58" fill="#c0835f"/>
  <path d="M42 70 C48 64 56 66 60 68 C64 66 72 64 78 70 C72 72 66 71 60 70 C54 71 48 72 42 70 Z" fill="#2a1a10"/>
  <path d="M50 74 Q60 80 70 74" stroke="#5a2a1c" stroke-width="2.2" fill="#fff"/>
  <rect x="61" y="75" width="3.5" height="3.2" fill="#2a1a10"/>
</svg>`;
