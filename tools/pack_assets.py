#!/usr/bin/env python3
"""Packs selected sprites from assets_src (DawnLike CC-BY 4.0, RC Art CC0, 2D special effects CC0,
Kenney RPG sounds CC0) into public/assets/atlas.png + atlas.json (Phaser JSON-hash) and sfx/*.mp3.
Run: python3 tools/pack_assets.py [--preview out.png]"""
import json, os, sys, glob, subprocess
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets_src')
DL = os.path.join(SRC, 'DawnLike_5')
OUT = os.path.join(ROOT, 'public', 'assets')

# key: (sheet, row, col) — 2-frame characters from DawnLike/Characters/<sheet>0.png and <sheet>1.png
CHARS = {
    # --- base classes, rarity 0..5 ---
    'warrior_0': ('Player', 3, 4), 'warrior_1': ('Player', 0, 4), 'warrior_2': ('Player', 7, 4),
    'warrior_3': ('Player', 3, 3), 'warrior_4': ('Humanoid', 1, 2), 'warrior_5': ('Humanoid', 15, 2),
    'archer_0': ('Player', 1, 3), 'archer_1': ('Humanoid', 5, 1), 'archer_2': ('Player', 3, 2),
    'archer_3': ('Player', 7, 2), 'archer_4': ('Humanoid', 5, 5), 'archer_5': ('Humanoid', 3, 5),
    'mage_0': ('Player', 0, 6), 'mage_1': ('Player', 3, 6), 'mage_2': ('Humanoid', 10, 1),
    'mage_3': ('Player', 3, 7), 'mage_4': ('Humanoid', 10, 3), 'mage_5': ('Humanoid', 18, 2),
    'priest_0': ('Player', 4, 0), 'priest_1': ('Player', 4, 1), 'priest_2': ('Player', 8, 0),
    'priest_3': ('Humanoid', 16, 0), 'priest_4': ('Humanoid', 15, 0), 'priest_5': ('Humanoid', 25, 0),
    'rogue_0': ('Player', 4, 3), 'rogue_1': ('Player', 4, 2), 'rogue_2': ('Humanoid', 2, 6),
    'rogue_3': ('Humanoid', 7, 4), 'rogue_4': ('Humanoid', 2, 5), 'rogue_5': ('Player', 8, 2),
    'shield_0': ('Player', 11, 1), 'shield_1': ('Humanoid', 4, 0), 'shield_2': ('Humanoid', 4, 3),
    'shield_3': ('Humanoid', 16, 2), 'shield_4': ('Player', 3, 1), 'shield_5': ('Humanoid', 17, 0),
    # --- hybrids ---
    'h_lancer': ('Humanoid', 4, 5), 'h_runeblade': ('Player', 7, 5), 'h_paladin': ('Humanoid', 4, 6),
    'h_berserker': ('Player', 3, 5), 'h_guardian': ('Player', 11, 5), 'h_arcanearcher': ('Player', 7, 0),
    'h_stararcher': ('Humanoid', 3, 4), 'h_sniper': ('Humanoid', 5, 6), 'h_bastion': ('Player', 11, 3),
    'h_druid': ('Player', 7, 6), 'h_shadow': ('Undead', 5, 1), 'h_keeper': ('Humanoid', 10, 2),
    'h_plague': ('Player', 8, 6), 'h_templar': ('Player', 7, 7), 'h_duelist': ('Humanoid', 7, 1),
    # --- legends ---
    'l_archangel': ('Humanoid', 25, 1), 'l_dragonmage': ('Demon', 6, 0), 'l_reaper': ('Undead', 8, 1),
    'l_titan': ('Misc', 3, 1), 'l_bladeking': ('Player', 13, 1),
    'summon_wolf': ('Dog', 3, 1),
    # --- enemies: day ---
    'e_bandit': ('Humanoid', 0, 0), 'e_thief': ('Humanoid', 2, 0), 'e_bandit_archer': ('Humanoid', 5, 0),
    'e_wolf': ('Dog', 1, 0), 'e_goblin': ('Player', 14, 0), 'e_boar': ('Quadraped', 0, 3),
    'e_orc': ('Player', 12, 0), 'e_brute': ('Humanoid', 0, 7),
    # --- enemies: night ---
    'e_zombie': ('Undead', 0, 0), 'e_skeleton': ('Undead', 2, 0), 'e_skel_archer': ('Undead', 2, 4),
    'e_bat': ('Avian', 1, 0), 'e_ghost': ('Undead', 4, 0), 'e_slime': ('Slime', 0, 0),
    'e_imp': ('Demon', 4, 1), 'e_demon': ('Demon', 1, 1), 'e_mummy': ('Undead', 1, 0),
    'e_vampire': ('Undead', 3, 0), 'e_wraith': ('Undead', 5, 0), 'e_spider': ('Pest', 2, 2),
    # --- bosses ---
    'b_ogre': ('Humanoid', 1, 1), 'b_lich': ('Undead', 2, 7), 'b_dragon': ('Reptile', 3, 3),
    'b_demonlord': ('Demon', 1, 0), 'b_beholder': ('Elemental', 5, 2),
    # --- secret (DawnLike license request) ---
    'platino': ('Reptile', 12, 3),
}

# key: (relative path, x, y, w, h)
OBJS = {
    'tree_round': ('Objects/Tree0.png', 48, 48, 16, 16),
    'tree_pine': ('Objects/Tree0.png', 48, 240, 16, 16),
    'tree_dead': ('Objects/Tree0.png', 144, 48, 16, 16),
    'tree_autumn': ('Objects/Tree0.png', 48, 528, 16, 16),
    'grass_tile': ('Objects/Floor.png', 128, 112, 16, 16),
    'dirt_tile': ('Objects/Floor.png', 16, 304, 16, 16),
    'proj_fire': ('Objects/Effect0.png', 16, 240, 16, 16),
    'proj_ice': ('Objects/Effect0.png', 16, 256, 16, 16),
    'proj_bolt': ('Objects/Effect0.png', 16, 272, 16, 16),
    'proj_orb': ('Objects/Effect0.png', 16, 288, 16, 16),
    'proj_poison': ('Objects/Effect0.png', 16, 304, 16, 16),
    'proj_arrow': ('Objects/Effect0.png', 16, 320, 16, 16),
    'proj_holy': ('Objects/Effect0.png', 112, 352, 16, 16),
    'fx_smallfire': ('Objects/Effect0.png', 16, 336, 16, 16),
    'fire_0': ('Objects/Effect0.png', 16, 336, 16, 16),
    'fire_1': ('Objects/Effect1.png', 16, 336, 16, 16),
    'fx_shield': ('Objects/Effect0.png', 48, 368, 16, 16),
    'chest': ('Items/Chest0.png', 0, 0, 16, 16),
    'chest_gold': ('Items/Chest0.png', 32, 0, 16, 16),
}
# 3x3 sampling of DawnLike item sheets for icons
ITEM_TILES = {
    'coin': ('Items/Money.png', 0, 0), 'gem': ('Items/Money.png', 2, 1), 'skull': ('Items/Flesh.png', 0, 0),
    'potion': ('Items/Potion.png', 0, 0), 'sword_icon': ('Items/MedWep.png', 0, 0),
    'bow_icon': ('Items/Ammo.png', 0, 0), 'book_icon': ('Items/Book.png', 0, 0),
    'shield_icon': ('Items/Shield.png', 0, 0), 'dagger_icon': ('Items/ShortWep.png', 0, 0),
    'ankh_icon': ('Items/Amulet.png', 0, 0), 'wand_icon': ('Items/Wand.png', 0, 0),
}
GROUND_DECOR = {f'flower_{i}': ('Objects/Ground0.png', i % 8, 2 + i // 8) for i in range(8)}
GROUND_DECOR.update({f'tuft_{i}': ('Objects/Ground0.png', i % 8, 0) for i in range(4)})
GROUND_DECOR.update({f'rock_{i}': ('Items/Rock.png', i, 0) for i in range(4)})

# animations: key -> (dir glob, count)
FX_DIRS = {
    'campfire': ('rc_art_-_fire_smoke_animations/*/Sprites/FirePlume_17x1', 'Fire_Plume_{}.png', 17),
    'burst': ('rc_art_-_fire_smoke_animations/*/Sprites/FireBurst_11x1', 'Fire_Burst_{}.png', 11),
    'blast': ('rc_art_-_fire_smoke_animations/*/Sprites/FireBlast_18x1', 'Fire_Blast_{}.png', 18),
    'magic': ('2d-special-effects/magic_effect', 'magic_effect_{:02d}.png', 10),
    'magic2': ('2d-special-effects/magic_effect_2', 'magic_effect_2_{:02d}.png', 10),
    'green': ('2d-special-effects/green_effect', 'green_effect_{:02d}.png', 10),
    'sparks': ('2d-special-effects/sparks_effect', 'sparks_effect_{:02d}.png', 12),
    'glow': ('2d-special-effects/light_glow_effect', 'light_glow_{:02d}.png', 10),
}

SOUNDS = {
    'coin': 'handleCoins.ogg', 'coin2': 'handleCoins2.ogg', 'slash': 'knifeSlice.ogg', 'slash2': 'knifeSlice2.ogg',
    'chop': 'chop.ogg', 'draw': 'drawKnife1.ogg', 'draw2': 'drawKnife2.ogg', 'block': 'metalPot1.ogg',
    'block2': 'metalPot2.ogg', 'click': 'metalClick.ogg', 'latch': 'metalLatch.ogg', 'page': 'bookFlip2.ogg',
    'open': 'bookOpen.ogg', 'cloth': 'cloth2.ogg', 'creak': 'creak1.ogg', 'drop': 'dropLeather.ogg',
    'step': 'footstep03.ogg',
}


def tile(path, col, row, size=16):
    im = Image.open(os.path.join(DL, path)).convert('RGBA')
    return im.crop((col * size, row * size, col * size + size, row * size + size))


def collect():
    frames = {}
    for key, (sheet, r, c) in CHARS.items():
        for f in (0, 1):
            frames[f'{key}_{f}'] = tile(f'Characters/{sheet}{f}.png', c, r)
    for key, (path, x, y, w, h) in OBJS.items():
        frames[key] = Image.open(os.path.join(DL, path)).convert('RGBA').crop((x, y, x + w, y + h))
    for key, (path, c, r) in ITEM_TILES.items():
        frames[key] = tile(path, c, r)
    for key, (path, c, r) in GROUND_DECOR.items():
        frames[key] = tile(path, c, r)
    for key, (pat, name, n) in FX_DIRS.items():
        d = glob.glob(os.path.join(SRC, pat))[0]
        for i in range(n):
            frames[f'{key}_{i}'] = Image.open(os.path.join(d, name.format(i + 1))).convert('RGBA')
    return frames


def pack(frames, width=1024, pad=2):
    items = sorted(frames.items(), key=lambda kv: (-kv[1].height, kv[0]))
    x = y = shelf_h = 0
    placed = {}
    for k, im in items:
        w, h = im.size
        if x + w + pad > width:
            x, y, shelf_h = 0, y + shelf_h + pad, 0
        placed[k] = (x, y, w, h)
        x += w + pad
        shelf_h = max(shelf_h, h)
    height = y + shelf_h
    hp = 1
    while hp < height:
        hp *= 2
    atlas = Image.new('RGBA', (width, hp), (0, 0, 0, 0))
    data = {'frames': {}, 'meta': {'image': 'atlas.png', 'size': {'w': width, 'h': hp}, 'scale': '1',
            'credits': 'DawnLike by DragonDePlatino (CC-BY 4.0), palette by DawnBringer; RC Art fire (CC0); 2D special effects (CC0)'}}
    for k, (x, y, w, h) in placed.items():
        atlas.alpha_composite(frames[k], (x, y))
        data['frames'][k] = {'frame': {'x': x, 'y': y, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
                             'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h}, 'sourceSize': {'w': w, 'h': h}}
    return atlas, data


def ground_texture():
    """128x128 seamless bright grass made of DawnLike grass tile + sparse flowers."""
    grass = Image.open(os.path.join(DL, 'Objects/Floor.png')).convert('RGBA').crop((128, 112, 144, 128))
    tex = Image.new('RGBA', (128, 128))
    for ty in range(8):
        for tx in range(8):
            tex.alpha_composite(grass, (tx * 16, ty * 16))
    return tex


def sounds():
    sdir = os.path.join(OUT, 'sfx')
    os.makedirs(sdir, exist_ok=True)
    for key, fn in SOUNDS.items():
        src = os.path.join(SRC, 'RPGsounds_Kenney', 'OGG', fn)
        dst = os.path.join(sdir, key + '.mp3')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-b:a', '64k', dst], check=True)


def preview(frames, out):
    keys = [k for k in frames if not k.endswith('_1')]
    cols = 10
    cw, ch = 90, 84
    rows = (len(keys) + cols - 1) // cols
    img = Image.new('RGBA', (cols * cw, rows * ch), (52, 56, 70, 255))
    d = ImageDraw.Draw(img)
    for i, k in enumerate(keys):
        im = frames[k]
        s = max(1, min(4, 64 // max(im.size)))
        im = im.resize((im.width * s, im.height * s), Image.NEAREST)
        x, y = (i % cols) * cw, (i // cols) * ch
        img.alpha_composite(im, (x + (cw - im.width) // 2, y + 2))
        d.text((x + 2, y + ch - 14), k[:15], fill=(255, 255, 120, 255))
    img.save(out)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    frames = collect()
    if '--preview' in sys.argv:
        preview(frames, sys.argv[sys.argv.index('--preview') + 1])
        sys.exit(0)
    atlas, data = pack(frames)
    atlas.save(os.path.join(OUT, 'atlas.png'), optimize=True)
    with open(os.path.join(OUT, 'atlas.json'), 'w') as f:
        json.dump(data, f, separators=(',', ':'))
    ground_texture().save(os.path.join(OUT, 'grass.png'))
    sounds()
    print('frames:', len(frames), 'atlas:', atlas.size)
