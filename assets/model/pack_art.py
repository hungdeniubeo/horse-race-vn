"""Package the original 3D renders as transparent WebP data URIs for the client."""
import base64, io, json, sys
from pathlib import Path
from PIL import Image
source = Path(sys.argv[1])
images = [Image.open(source / f'{name}.png').convert('RGBA') for name in ('red', 'gold', 'blue', 'green')]
bounds = [im.getchannel('A').point(lambda p: 255 if p > 8 else 0).getbbox() for im in images]
left, top = min(b[0] for b in bounds), min(b[1] for b in bounds)
right, bottom = max(b[2] for b in bounds), max(b[3] for b in bounds)
crop = (max(0,left-3), max(0,top-3), min(images[0].width,right+3), min(images[0].height,bottom+3))
uris = []
for im in images:
    im = im.crop(crop)
    im.thumbnail((300,300), Image.Resampling.LANCZOS)
    output = io.BytesIO()
    im.save(output, format='WEBP', quality=90, method=6)
    uris.append('data:image/webp;base64,'+base64.b64encode(output.getvalue()).decode('ascii'))
payload = '// Generated from original Blender geometry by assets/model/pack_art.py.\nexport const HORSE_ART = '+json.dumps(uris,indent=2)+';\n'
payload += '''
export function makeHorseArt(color) {
  const img = document.createElement('img');
  img.className = 'horse-art';
  img.src = HORSE_ART[color] || HORSE_ART[0];
  img.alt = '';
  img.draggable = false;
  img.setAttribute('aria-hidden', 'true');
  return img;
}
'''
Path('src/horse-art.js').write_text(payload)
print('Packaged',len(uris),'renders; crop',crop,'bytes',len(payload))
