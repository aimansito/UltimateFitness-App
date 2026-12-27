#!/bin/sh
# Monta fuentes/espalda-voz.mp4 (vídeo al ritmo de la voz) y fuentes/espalda-voz.m4a (voz + música)
set -e
R=/c/xampp/htdocs/ultimate-fitness/marketing
V="$R/contenido/para-publicar/videos"
ORIG="$V/copy_9BEF6746-EFCD-43B0-843F-3F7C1278CD44.mp4"
OUT="$R/rutinas/fuentes"
A1="$V/WhatsApp Ptt 2026-12-22 at 14.33.16.ogg"
A2="$V/WhatsApp Ptt 2026-12-22 at 14.33.39.ogg"
A3="$V/WhatsApp Ptt 2026-12-22 at 14.33.54.ogg"
A4="$V/WhatsApp Ptt 2026-12-22 at 14.34.12.ogg"
TOTAL=44.5

# Voz: los 4 audios seguidos con 0,2 s entre ellos (empiezan en 0 / 18.37 / 23.27 / 30.27)
# Música del original por debajo (-20 dB respecto a su nivel) y voz normalizada
ffmpeg -hide_banner -loglevel error -y -i "$A1" -i "$A2" -i "$A3" -i "$A4" -i "$ORIG" -filter_complex "
[0:a]aresample=48000,aformat=channel_layouts=mono,highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=120[v1];
[1:a]aresample=48000,aformat=channel_layouts=mono,highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,adelay=18370:all=1[v2];
[2:a]aresample=48000,aformat=channel_layouts=mono,highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,adelay=23270:all=1[v3];
[3:a]aresample=48000,aformat=channel_layouts=mono,highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,adelay=30270:all=1[v4];
[v1][v2][v3][v4]amix=inputs=4:normalize=0:duration=longest,apad=whole_dur=$TOTAL,loudnorm=I=-15:TP=-1.5:LRA=9,aformat=channel_layouts=stereo[voz];
[4:a]atrim=0:$TOTAL,asetpts=PTS-STARTPTS,aresample=48000,volume=-21dB,afade=t=in:d=0.3,afade=t=out:st=42.5:d=2[mus];
[voz][mus]amix=inputs=2:normalize=0:duration=longest,atrim=0:$TOTAL,alimiter=limit=0.89[a]" \
  -map "[a]" -c:a aac -b:a 192k "$OUT/espalda-voz.m4a"

# Vídeo: cada clip dura lo que la voz habla de ese ejercicio (inicio en el original, duración que
# se coge, duración final; si la final es mayor, el clip va un poco más lento)
seg() { echo "$1:$2:$3"; }
SEGS="
0.0:2.97:2.97
3.0:5.27:5.27
9.0:5.16:5.16
26.5:4.85:4.85
39.0:6.05:6.05
45.6:4.55:5.30
50.25:4.45:5.00
54.75:6.25:6.25
"
F=""; C=""; i=0
for s in $SEGS; do
  a=$(echo $s | cut -d: -f1); d=$(echo $s | cut -d: -f2); f=$(echo $s | cut -d: -f3)
  k=$(awk "BEGIN{printf \"%.5f\", $f/$d}")
  F="$F[0:v]trim=start=$a:duration=$d,setpts=(PTS-STARTPTS)*$k,fps=30,trim=duration=$f[v$i];"
  C="$C[v$i]"; i=$((i+1))
done
ffmpeg -hide_banner -loglevel error -y -i "$ORIG" -filter_complex "${F}${C}concat=n=$i:v=1:a=0[v]" \
  -map "[v]" -c:v libx264 -crf 12 -preset medium -pix_fmt yuv420p -an "$OUT/espalda-voz.mp4"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/espalda-voz.mp4"
