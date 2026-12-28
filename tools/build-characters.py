from pathlib import Path
import subprocess, tempfile
# Hand-designed original chibi vector sprites. 14 rows x 4 role columns.
T=112
O="#2a3430"
W="#fff8e9"
def ftag(tag,**kw):
 return '<'+tag+' '+' '.join(k.replace('_','-')+'="'+str(v)+'"' for k,v in kw.items())+'/>'
def circle(x,y,r,c,s=O,sw=2.4):
 return ftag('circle',cx=x,cy=y,r=r,fill=c,stroke=s,stroke_width=sw)
def ell(x,y,rx,ry,c,s=O,sw=2.4,rot=0):
 a=ftag('ellipse',cx=x,cy=y,rx=rx,ry=ry,fill=c,stroke=s,stroke_width=sw)
 return a if not rot else f'<g transform="rotate({rot} {x} {y})">{a}</g>'
def path(d,c='none',s=O,sw=2.4):
 return ftag('path',d=d,fill=c,stroke=s,stroke_width=sw,stroke_linejoin="round",stroke_linecap="round")
def rect(x,y,w,h,r,c,s=O,sw=2.4):
 return ftag('rect',x=x,y=y,width=w,height=h,rx=r,fill=c,stroke=s,stroke_width=sw)
def eye(x,y):
 return ell(x,y,4,5.1,"#202d2b","none",0)+circle(x-1,y-1.5,1.3,"#ffffff","none",0)
def eyes(x1=42,x2=65,y=43):
 return eye(x1,y)+eye(x2,y)
def blush(x,y,c="#e99791"):
 return ell(x,y,5,2.7,c,"none",0)
def mouth(x=54,y=55):
 return path(f'M{x-6} {y} Q{x} {y+6} {x+6} {y}',"none",O,1.8)
def heart(x,y,c="#ef7898",scale=1):
 return f'<g transform="translate({x} {y}) scale({scale})">'+path('M0 3 C-9 -5 -5 -12 0 -7 C5 -12 9 -5 0 3 Z',c,O,1.3)+'</g>'
def nose(x=54,y=50,c="#684e45"):
 return ell(x,y,4.3,3,c,O,1.2)
def body(c,belly=None,tail=''):
 return tail+ell(40,96,11,6,c)+ell(66,96,11,6,c)+ell(53,76,22,25,c)+ell(53,82,14,15,belly or W,"none",0)+ell(29,72,9,12,c,O,2.4,-24)+ell(75,72,9,12,c,O,2.4,24)
def face(cx=54,cy=44,rx=27,ry=23,c=W):
 return ell(cx,cy,rx,ry,c)
def head(theme):
 # Return rear silhouette and foreground face, ears and species details.
 if theme=='rat':
  return (circle(29,31,14,'#aab9bd')+circle(78,31,14,'#aab9bd')+circle(29,31,8,'#efb8b8','none')+circle(78,31,8,'#efb8b8','none')+
   face(c='#b9c7c8')+ell(53,51,16,12,'#f4e7df','none')+eyes()+nose()+mouth(54,56)+path('M38 53 L25 50 M39 57 L25 60 M68 53 L81 50 M67 57 L81 60','none','#556766',1.6))
 if theme=='ox':
  return (path('M30 34 Q16 24 20 13 Q26 21 39 22 L42 36 Z','#e6c192')+path('M67 32 L69 21 Q82 21 88 12 Q92 25 78 36 Z','#e6c192')+
   ell(25,38,13,7,'#886650',O,2.3,-25)+ell(81,38,13,7,'#886650',O,2.3,25)+face(c='#f8e4c7')+path('M29 39 Q35 21 53 22 Q53 36 43 40 Q34 45 29 39 Z','#85634f','none')+
   ell(54,54,20,12,'#cda27f')+eyes(y=42)+ell(47,54,2.8,2,'#6a5146','none')+ell(61,54,2.8,2,'#6a5146','none')+mouth(54,58))
 if theme=='tiger':
  return (circle(31,29,11,'#ec9a45')+circle(76,29,11,'#ec9a45')+circle(31,29,5,'#644939','none')+circle(76,29,5,'#644939','none')+face(c='#f3a64c')+
   ell(43,55,13,10,W,'none')+ell(64,55,13,10,W,'none')+path('M41 24 L45 36 L49 24 Z','#523b34','none')+path('M54 22 L56 35 L61 23 Z','#523b34','none')+
   path('M28 42 L40 46 L29 48 Z M78 40 L67 45 L78 47 Z M32 53 L41 54 L35 58 Z M75 52 L66 54 L73 58 Z','#523b34','none')+eyes()+nose(c='#593e39')+mouth(54,55))
 if theme=='rabbit':
  return (ell(37,19,9,20,'#ece9df',O,2.4,-14)+ell(70,18,9,20,'#ece9df',O,2.4,14)+ell(37,19,4,13,'#edb4b7','none',0,-14)+ell(70,18,4,13,'#edb4b7','none',0,14)+
   face(c='#f1ede7')+eyes(y=43)+blush(33,52)+blush(74,52)+nose(c='#c18f8d')+mouth(54,56)+rect(51,57,6,7,1,'#ffffff',O,1))
 if theme=='dragon':
  return (path('M31 32 L22 18 L38 22 L41 31 L43 9 L51 24 L62 23 L71 9 L71 31 L84 20 L78 38 Z','#f8cb65')+
   path('M30 35 Q12 30 19 48 L31 48 Z','#72bbb0')+path('M78 35 Q95 30 88 48 L77 48 Z','#72bbb0')+face(c='#6bc7b8')+
   path('M44 26 Q49 33 54 24 Q59 33 64 26','none','#2b827c',2.6)+ell(54,53,19,13,'#bde7d3')+eyes(y=41)+ell(47,52,2.4,1.8,'#3a6660','none')+ell(61,52,2.4,1.8,'#3a6660','none')+mouth(54,58)+path('M37 49 Q20 45 16 56 M71 49 Q88 45 92 56','none','#e9c76c',2))
 if theme=='snake':
  return (path('M31 40 Q28 21 54 21 Q80 21 78 40 Q84 53 68 61 Q54 69 39 61 Q23 53 31 40 Z','#87c96e')+
   path('M34 50 Q54 43 74 50 Q71 63 54 65 Q37 63 34 50 Z','#dbefae','none')+eyes(y=41)+circle(48,51,1.5,'#496b40','none')+circle(60,51,1.5,'#496b40','none')+
   mouth(54,56)+path('M54 59 L54 66 M54 66 L50 69 M54 66 L58 69','none','#e26f71',2)+path('M48 27 L54 31 L60 27','none','#4d9656',2.5))
 if theme=='horse':
  return (path('M32 37 L28 9 Q41 9 45 30 Z','#b98152')+path('M65 29 Q71 9 81 9 L78 38 Z','#b98152')+path('M34 17 L35 29 M75 17 L72 29','none','#774c3d',3)+
   path('M29 41 Q26 19 53 20 Q72 20 79 41 L72 54 L35 54 Z','#65483b')+ell(54,44,24,26,'#bd895d')+
   path('M33 29 Q42 18 57 22 Q59 34 47 35 L39 42 Z','#65483b','none')+ell(54,57,17,12,'#e6c39a')+eyes(y=43)+ell(47,56,2.6,2,'#634e3e','none')+ell(61,56,2.6,2,'#634e3e','none')+mouth(54,61))
 if theme=='sheep':
  wool=''.join(circle(x,y,r,'#f5ebd6',O,2) for x,y,r in [(31,33,13),(28,46,12),(39,22,13),(53,19,14),(68,22,13),(78,33,13),(79,47,12),(67,60,12),(42,60,12)])
  return (ell(24,39,15,8,'#d7b394',O,2.2,-20)+ell(84,39,15,8,'#d7b394',O,2.2,20)+wool+
   ell(54,46,23,21,'#d9b58e')+path('M34 37 Q33 22 45 24 Q51 16 59 24 Q72 22 74 36 Q63 32 54 35 Q44 30 34 37 Z','#fff1d8')+eyes(y=44)+blush(36,51)+blush(72,51)+nose(c='#856456')+mouth(54,56))
 if theme=='monkey':
  return (circle(27,40,13,'#b67b55')+circle(81,40,13,'#b67b55')+circle(27,40,7,'#e6b49b','none')+circle(81,40,7,'#e6b49b','none')+
   face(c='#a9734e')+path('M31 40 Q35 26 48 31 Q54 25 60 31 Q74 26 77 41 Q78 57 65 63 Q54 70 41 63 Q31 56 31 40 Z','#f1cbab')+eyes()+nose(c='#9c6a58')+mouth(54,55))
 if theme=='rooster':
  return (path('M41 28 Q29 9 43 10 Q49 10 50 19 Q51 1 62 10 Q67 15 62 22 Q76 8 78 19 Q76 26 69 30 Z','#e6685d')+
   path('M29 44 L19 35 L30 33 M77 44 L88 35 L77 33','#fff0cb')+face(c='#f5ead0')+eyes(y=41)+path('M44 48 L54 45 L64 48 L54 57 Z','#ffb651')+
   path('M51 57 Q44 70 54 69 Q61 68 57 58 Z','#e6685d')+blush(34,49)+blush(74,49))
 if theme=='dog':
  return (ell(27,42,13,22,'#966b4e',O,2.4,18)+ell(80,42,13,22,'#966b4e',O,2.4,-18)+face(c='#f1d4a8')+
   ell(38,38,12,13,'#c59871','none')+ell(54,54,19,12,'#fff2db','none')+eyes()+nose(c='#54463e')+mouth(54,56)+path('M54 50 L54 56','none',O,1.4))
 if theme=='boar':
  return (path('M31 36 L22 11 L45 26 Z','#a87b64')+path('M65 25 L86 11 L78 36 Z','#a87b64')+path('M30 19 L35 29 M78 18 L74 29','none','#e2a19d',3.6)+
   face(c='#a67d65')+path('M30 38 L31 25 L39 28 L45 18 L51 26 L60 18 L64 27 L74 25 L78 39','none','#624c42',3)+eyes(y=41)+
   ell(54,54,18,12,'#dfab9e')+ell(47,53,2.7,3.5,'#795f55','none')+ell(61,53,2.7,3.5,'#795f55','none')+
   path('M38 57 Q31 54 33 46 Q40 50 42 57 Z','#fff3da')+path('M70 57 Q77 54 75 46 Q68 50 66 57 Z','#fff3da')+mouth(54,60))
 if theme=='pumpkin':
  return (path('M49 26 Q47 15 53 10 L58 12 L60 26 Z','#7a9b55')+face(c='#f7a445')+ell(40,44,15,23,'#f9b84f','#c4773b',1.6)+ell(68,44,15,23,'#f9b84f','#c4773b',1.6)+ell(54,44,16,24,'#ffb44c','#c4773b',1.6)+
   path('M34 45 L43 35 L48 45 Z M60 45 L65 35 L74 45 Z','#43342c','none')+path('M44 53 L48 56 L52 53 L57 57 L61 53 L66 53 Q54 68 43 54 Z','#43342c','none'))
 if theme=='skeleton':
  return (path('M31 29 Q54 11 77 29 Q86 44 76 55 L67 55 L66 65 L42 65 L41 55 L32 55 Q22 43 31 29 Z','#f2eee1')+ell(42,42,8,9,'#46504b','none')+ell(66,42,8,9,'#46504b','none')+
   circle(40,41,2.4,'#ffffff','none')+circle(64,41,2.4,'#ffffff','none')+path('M51 53 L54 48 L57 53 Z','#46504b','none')+path('M46 59 L62 59 M49 56 L49 64 M59 56 L59 64','none','#46504b',1.7))
 if theme=='ghost':
  return (path('M28 45 Q28 19 54 19 Q80 19 80 45 L80 60 Q75 69 67 60 Q61 68 54 60 Q47 68 41 60 Q33 69 28 60 Z','#e5f0ec')+
   eyes(y=43)+blush(34,52,'#becddb')+blush(74,52,'#becddb')+mouth(54,52))
 if theme=='santa':
  return (face(c='#f6c5a2')+path('M29 43 Q29 65 42 66 Q47 73 54 68 Q60 73 66 66 Q80 65 80 43 L70 48 Q66 54 54 50 Q42 54 38 48 Z','#fff5df')+
   path('M29 35 Q30 15 57 16 Q77 16 88 7 L84 32 Q69 39 29 35 Z','#dc695f')+rect(27,31,54,10,5,'#fff5df')+circle(88,8,7,'#fff5df')+eyes(y=44)+nose(c='#de9984')+mouth(54,57))
 if theme=='reindeer':
  return (path('M35 33 L27 17 L18 14 M27 17 L30 6 M73 33 L82 17 L91 13 M82 17 L79 6','none','#77553f',5)+
   ell(25,35,13,7,'#c49166',O,2.3,-24)+ell(82,35,13,7,'#c49166',O,2.3,24)+face(c='#c69770')+ell(54,54,19,12,'#f0d0ae','none')+
   eyes()+circle(54,51,5.5,'#e26960')+mouth(54,58))
 if theme=='snowman':
  return (circle(54,43,25,'#f1f5ee')+path('M31 28 L34 9 L72 9 L77 28 Z','#54675f')+rect(27,25,54,8,3,'#51635e')+rect(35,20,36,6,2,'#e69067','none')+
   eyes()+path('M52 48 L70 51 L52 55 Z','#f5a54f')+mouth(54,58)+blush(34,51)+blush(74,51))
 if theme=='elf':
  return (path('M30 36 L14 27 Q17 42 30 48 Z','#edbea0')+path('M78 36 L94 27 Q91 42 78 48 Z','#edbea0')+face(c='#f3c8a7')+
   path('M28 36 Q24 22 42 22 Q61 15 79 36 L72 41 Q62 30 49 32 Q35 37 28 36 Z','#b98d50','none')+eyes()+blush(34,52)+blush(74,52)+nose(c='#d59c7f')+mouth(54,56))
 raise ValueError(theme)

themes=['rat','ox','tiger','rabbit','dragon','snake','horse','sheep','monkey','rooster','dog','boar','halloween','christmas']
roles=['rapid','shield','double','heal']
role_colors={'rapid':'#ffcd69','shield':'#75dfff','double':'#d3b1ff','heal':'#ff99b4'}
coats={'rat':'#abbfbd','ox':'#e1c4a0','tiger':'#eca44e','rabbit':'#eeeae3','dragon':'#79c9bb','snake':'#87c96e','horse':'#b98155','sheep':'#f2e4c9','monkey':'#ae7d58','rooster':'#f2dfb5','dog':'#d5ab79','boar':'#a87d65','pumpkin':'#f2a340','skeleton':'#d8e0d9','ghost':'#d8eae6','santa':'#d75e55','reindeer':'#c39572','snowman':'#ecf0ea','elf':'#7dad7b'}
def tail_for(theme,c):
 if theme=='rat': return path('M35 89 Q8 88 11 105 Q13 112 23 104','none','#d4a4a7',5)
 if theme=='monkey':return path('M34 86 Q13 91 15 103 Q17 110 25 105 Q32 98 23 95','none',c,7)
 if theme=='tiger':return path('M71 86 Q91 97 98 84 Q101 78 93 76','none',c,8)+path('M88 92 L89 84 M96 86 L91 82','none','#604537',3)
 if theme=='dragon':return path('M34 92 Q16 98 10 86 L13 78 L23 87 L37 81 Z',c)
 if theme=='snake':return path('M36 83 Q9 79 12 98 Q13 108 39 103 L67 103 Q88 100 81 87 Z',c)
 if theme=='dog':return path('M74 85 Q92 74 95 82 Q91 98 74 94 Z',c)
 if theme=='horse':return path('M32 76 Q10 76 17 98 L26 103 L34 89 Z','#684b3d')
 if theme=='rooster':return path('M35 83 Q17 79 15 59 Q29 57 31 72 Q27 50 40 47 Q49 73 35 83 Z','#5ca794')
 if theme=='boar':return path('M78 84 Q99 82 96 92 Q92 98 86 91','none',c,5)
 return ''
def wardrobe(role,theme,c):
 # Props form distinct, strong silhouettes; animal heads remain visible.
 if role=='rapid':
  # Golden scarf, oversized cowboy hat and a playful cyan ray pistol.
  bandana=path('M37 67 Q53 76 68 67 L61 81 L48 83 Z','#e49b54')+path('M49 78 L43 89 L56 82 Z','#e49b54')
  hat=path('M26 31 Q21 29 20 23 L31 25 L35 11 Q48 6 62 12 L69 25 L83 23 Q79 31 67 33 Z','#b77f49')+path('M34 24 L68 24 L70 29 L32 29 Z','#f8cd77',O,1.4)
  # Blaster has rounded toy shape, contrasting lip, no real weapon details.
  prop=ell(76,75,8,7,c)+path('M78 60 L93 57 Q104 57 104 66 L101 70 L89 70 L87 79 L79 79 L80 68 L74 68 L74 61 Z','#84d8d8')+rect(94,60,12,8,3,'#ffd36b')+circle(85,64,2.6,'#326d70','none')
  return bandana,hat,prop
 if role=='shield':
  armor=path('M33 69 L43 66 L54 73 L66 66 L73 69 L72 88 Q54 101 34 88 Z','#7ba0a3')+path('M54 75 L54 93','none','#d2e5df',2)
  hat=path('M32 28 Q33 15 54 15 Q73 15 76 28 L70 32 L36 32 Z','#a3c4c4')+rect(34,27,40,6,2,'#d6e6df')+path('M54 16 L54 27','none','#627f81',2)
  prop=ell(76,73,8,8,c)+path('M74 58 Q90 56 104 60 L102 81 Q98 93 89 99 Q77 93 73 81 Z','#b7e5ee',O,2.8)+path('M79 64 L99 64 L97 80 Q95 87 89 92 Q82 87 80 80 Z','#398bb0',O,1.4)+path('M89 69 L95 77 L89 85 L83 77 Z','#fff4c6','none')
  return armor,hat,prop
 if role=='double':
  scarf=path('M37 68 Q54 75 70 68 L69 76 L61 79 L64 90 L56 84 L49 77 L39 76 Z','#aa8bd7')
  # Hand/hoof with raised index and middle fingers; one solid silhouette.
  prop=path('M73 67 Q71 62 74 56 L76 50 L75 34 Q75 30 79 30 Q83 30 83 35 L85 48 L94 35 Q97 32 100 35 Q102 38 98 43 L92 54 Q101 55 101 62 L97 73 Q93 81 84 79 L76 75 Z',c,O,2.8)+path('M85 48 L89 57 L93 55 M77 64 Q82 60 89 64','none',O,1.6)
  return scarf,'',prop
 if role=='heal':
  uniform=path('M33 70 L43 65 L54 74 L65 65 L74 70 L71 94 L36 94 Z','#fff5e7')+path('M43 66 L54 75 L65 66','none','#da879e',2)+heart(54,81,'#f397b1',.8)
  hat=path('M30 32 L35 14 L73 14 L78 32 Q54 38 30 32 Z','#fff7eb')+heart(54,27,'#ee8eac',.85)
  prop=ell(77,73,8,7,c)+path('M82 76 L82 69 Q90 63 98 69 L98 76','none',O,3)+rect(78,74,28,23,5,'#ffe1e5')+heart(92,88,'#ec789c',.8)
  return uniform,hat,prop
 raise ValueError(role)

def sprite(theme,role):
 actual=theme
 if theme=='halloween':actual={'rapid':'pumpkin','shield':'skeleton','double':'ghost','heal':'ghost'}[role]
 if theme=='christmas':actual={'rapid':'santa','shield':'reindeer','double':'snowman','heal':'elf'}[role]
 c=coats[actual]
 wardrobe_body,hat,prop=wardrobe(role,actual,c)
 # Santa's cowboy hat overlays his own brim, keeping red coat & beard prominent;
 # reindeer antlers remain outside helmet; elf nurse retains pointed ears.
 bg=body(c,tail=tail_for(actual,c))
 if actual=='santa':bg+=rect(32,79,42,8,3,'#514c42')+rect(48,78,11,10,2,'#f7d47b')
 if actual=='snowman':bg=ell(54,78,26,25,'#f1f4ea')+circle(54,81,3,'#49615d','none')+circle(54,92,3,'#49615d','none')
 if actual=='skeleton':bg+=path('M43 74 L65 74 M44 80 L64 80 M48 86 L60 86','none','#f8f4e8',3)
 return bg+wardrobe_body+head(actual)+hat+prop

out=Path(__file__).resolve().parent.parent
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{T*4}" height="{T*14}" viewBox="0 0 {T*4} {T*14}">']
for i,theme in enumerate(themes):
 for j,role in enumerate(roles):
  svg.append(f'<g id="{theme}-{role}" transform="translate({T*j} {T*i})">{sprite(theme,role)}</g>')
svg.append('</svg>')
# Regenerate the game atlas with Inkscape + ImageMagick (no external art).
with tempfile.TemporaryDirectory() as tmp:
 source=Path(tmp)/'characters.svg';full=Path(tmp)/'characters.png'
 source.write_text('\n'.join(svg),encoding='utf-8')
 subprocess.run(['inkscape',str(source),'--export-type=png','--export-filename='+str(full)],check=True)
 subprocess.run(['magick',str(full),'-strip','-colors','128','PNG8:'+str(out/'character-sprites.png')],check=True)
print(f'Created {len(themes)*len(roles)} original distinct sprite designs, {T*4}×{T*14}.')
