# 窗景实拍与音乐音频署名、许可与改动声明（Wikimedia Commons 三张窗景 + 十首音频）

本仓库 `public/assets/conservatory/` 下的三张室外窗景（`ruka.webp`、`tromso.webp`、`manhattan.webp`）为 Wikimedia Commons 实拍照片的修改版，逐张声明原图链接、作者、许可链接与改动如下。其余室内材质（`oak.webp`、`plaster.webp`、`runner.webp`、`stone.webp`、`wool.webp`）、木屋雪林窗景（`forest.webp`）、启动图（`opening-wide.webp`、`opening-portrait.webp`）、默认拍立得样片（`polaroid_1..6.webp`）及树灯位数据（`lights.json`）均为本项目作者原创建模与渲染素材；`model-source/winter-materials.py` 另附一套可选的纯程序化替代纹理生成脚本。

## 1. `public/assets/conservatory/ruka.webp`

- 原作品：*Snowy Trees (15520072273)*（Commons 文件 `File:Snowy Trees (15520072273).jpg`，芬兰 Ruka 雪林）
- 原图链接：https://commons.wikimedia.org/wiki/File:Snowy_Trees_(15520072273).jpg
- 作者：Timo Newton-Syms
- 许可：CC BY-SA 2.0（https://creativecommons.org/licenses/by-sa/2.0/）
- 原图：JPEG，4776×2731，3,420,646 字节
- 改动：等比缩小至宽 4096（4096×2342，LANCZOS），转为 WebP（quality 90，619,652 字节，SHA256 `456a9e8fddec2574c14ea0e613be1ee1933db6e4706f9a394cd1876edac1712d`）；未裁切；运行时按画面调整取景裁景与调色。修改版按 CC BY-SA 2.0 相同许可提供。

## 2. `public/assets/conservatory/tromso.webp`

- 原作品：*Aurora Borealis Tromsø Norway*（Commons 文件 `File:Aurora Borealis Tromsø Norway.jpg`）
- 原图链接：https://commons.wikimedia.org/wiki/File:Aurora_Borealis_Troms%C3%B8_Norway.jpg
- 作者：Andi Gentsch（Commons 记录 Credit：Flickr : Aurora Borealis）
- 许可：CC BY-SA 2.0（https://creativecommons.org/licenses/by-sa/2.0/）
- 原图：JPEG，4634×3069，8,144,623 字节
- 改动：转为 WebP（quality 91，4634×3069 原尺寸，不裁切不缩放，1,747,908 字节，SHA256 `14b7bad4bbacac0ad8a4f989a2b6e36e90a6afa36ee2e485cf11eb0f9e3eab81`）；运行时按画面调整取景裁景与调色。修改版按 CC BY-SA 2.0 相同许可提供。

## 3. `public/assets/conservatory/manhattan.webp`

- 原作品：*New York City Skyline at night*（Commons 文件 `File:New York City Skyline at night.jpg`；不带 The 的 4032×3024 原片，不是另一张 *The New York City Skyline at night.jpg*）
- 原图链接：https://commons.wikimedia.org/wiki/File:New_York_City_Skyline_at_night.jpg
- 作者：Jerry Steinfield（Commons 记录 Credit：Own work）
- 许可：CC BY-SA 4.0（https://creativecommons.org/licenses/by-sa/4.0/）
- 原图：JPEG，4032×3024，2,576,489 字节
- 改动：转为 WebP（quality 91，4032×3024 原尺寸，不裁切不缩放，1,685,542 字节，SHA256 `c98025d5778f5260cc876816e9d6cbcddb5c4d74abf04347ab93dd1dad30325f`）；运行时按画面调整取景裁景与调色。修改版按 CC BY-SA 4.0 相同许可提供。

## 4. 音乐与音频声明

本包 `public/assets/music/` 下的十首音频（原 3 首经典合唱/乐队实录 + 1 首轻碰音效 + 新增 6 首经典圣诞录音）均保留完整演出与时长，仅做不削波的线性增益、128 kbps CBR MP3 转码与署名元数据写入；无截短、循环、合成、录音叠加或动态压缩限幅。新增 6 首由 `carols-gpu/music` 原件按同一标准处理（同样仅线性增益与 128 kbps CBR 转码，去除封面图流，完整演出无裁切），来源均为 Wikimedia Commons 上的公有领域录音。逐首声明来源、作者、许可、处理与实测如下（评估用 ffmpeg 7.0.2 ebur128/loudnorm）：

### 4.1 `public/assets/music/silent.mp3`

- 原作品：*Silent Night (choral)*（Commons 文件 `File:Silent Night (choral).ogg`）
- 原音频链接：https://commons.wikimedia.org/wiki/File:Silent_Night_(choral).ogg
- 作者/演出：作曲 Franz Xaver Gruber，词 Joseph Mohr（1833）；United States Army Chorus 演唱，Col. (Ret.) Samuel R. Loboda 与 Maj. Dwayne S. Milburn 编配；2010 年专辑 *Christmas With The Chorus* 第 18 首；来源 http://www.usarmyband.com/Audio/christmas_with_the_chorus.html
- 许可：公有领域（美国陆军官方作品 PD-USGov-Military-Army；Commons 并标注 PD-old/PDM）
- 原件：Ogg Vorbis，44.1kHz 立体声，122 kbps，2,290,407 字节，SHA256 `a3c8d26367497ff9120273ea4425c75064dc35883cdddf5a6adc41b5cbb50717`
- 改动：完整时长 149.8645 秒（解码 PCM 采样数与原件一致）；线性增益 -3.22 dB；转 128 kbps CBR MP3（44.1kHz 立体声）；无裁切、循环、合成或动态处理。成品 SHA256 `6ab4744506de89e8a6b0b653bd676f7bafabd37cf504a8fea31e5a35bd0e5fa2`，实测 -19.0 LUFS / 真峰值 -5.2 dBTP。

### 4.2 `public/assets/music/deck.mp3`

- 原作品：*Deck the Halls (USAFB Concert Band)*（Commons 文件 `File:Deck the Halls (USAFB Concert Band).ogg`）
- 原音频链接：https://commons.wikimedia.org/wiki/File:Deck_the_Halls_(USAFB_Concert_Band).ogg
- 作者/演出：16 世纪威尔士传统曲调，词 Isaac Watts/传统，Peter Knight 编配；United States Air Force Band and Singing Sergeants 演出，指挥 Col. Lowell E. Graham；录于 11 月 17–21 日 Hylton Memorial Chapel, Dale City, Virginia；来源 http://www.usafband.af.mil/ensembles/BandEnsSongs.asp?ensemble=60
- 许可：公有领域（美国空军官方作品 PD-USGov-Military-Air Force；Commons 并标注 PDM 与 16 世纪作品 PD-old-100）
- 原件：Ogg Vorbis，44.1kHz 立体声，123 kbps，2,329,103 字节，SHA256 `9476dd5917b2bae3c932acd444a4bb6648648b7fce9b0136abad93d3c52bbb2f`
- 改动：完整时长 151.3273 秒（解码 PCM 采样数与原件一致）；线性增益 +2.00 dB；转 128 kbps CBR MP3（44.1kHz 立体声）；无削波、限幅、压缩或裁切。说明：原件 -24.96 LUFS / 真峰值 -3.25 dBTP，线性增益到 -19 LUFS 需 +5.96 dB（真峰值将达 +2.71 dBTP 削波），故按不削波且真峰值低于 -1.5 dB 的上限取 +2.00 dB，成品实测 -23.4 LUFS / 真峰值 -1.9 dBTP。成品 SHA256 `6162e8ef25278d93ee8c495fd5ec9e74f8b74651be0ed71d8e6b72dcc9a46aa1`。

### 4.3 `public/assets/music/jingle.mp3`

- 原作品：*Jingle Bells (2020) - Starlifter and Roots in Blue - United States Air Force Band of Mid-America*（Commons 文件同名）
- 原音频链接：https://commons.wikimedia.org/wiki/File:Jingle_Bells_(2020)_-_Starlifter_and_Roots_in_Blue_-_United_States_Air_Force_Band_of_Mid-America.mp3
- 作者/演出：作曲 James Pierpont（1857），SSgt Tim Davis 与 SrA David Duneman，混音/母带 SSgt Tim Davis；United States Air Force Band of Mid-America 的 Starlifter and Roots in Blue 演出；2020 年专辑 *The Spirit of the Season* 第 3 首；来源 https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/
- 许可：公有领域（美国空军官方作品 PD-USGov-Military-Air Force 适用于作曲、混音/母带、演出与录音；Commons 并标注 PDM 与作者 1893 年去世的 PD-old-100）
- 原件：MP3，48kHz 立体声，192 kbps（含封面图流），3,313,705 字节，SHA256 `0f0eacfd12edef725f8ca4a6a0cb3907ae7ecdce4218cbf6b490f961891a4c8e`
- 改动：完整时长 132.816 秒（解码 PCM 采样数与原件一致）；线性增益 -6.24 dB；转 128 kbps CBR MP3（48kHz 立体声）；去除封面图流；无裁切、循环、合成或动态处理。成品 SHA256 `cb6f2a9b90b72c4cf48fc78e4e8f06cac7cabbbabcb17de2047d872087604cd1`，实测 -19.0 LUFS / 真峰值 -6.6 dBTP。

### 4.4 `public/assets/music/chime.mp3`

- 原作品：Kenney Interface Sounds `glass_001.ogg`（库内路径 `sfx/kenney/assets/kenney/interface-sounds/Audio/glass_001.ogg`）
- 作者/来源：Kenney（www.kenney.nl），Interface Sounds 1.0，2020-02-11
- 许可：CC0 1.0 公有领域贡献（https://creativecommons.org/publicdomain/zero/1.0/）；许可文本见库内 `LICENSES/kenney-interface-sounds-license.txt`（SHA256 `f7966c773bbed0eca6a9c75081c44a178b38eae112724dbb5fdfbd4192d118a9`）
- 原件：Ogg Vorbis，44.1kHz 单声道，96 kbps，0.278 秒，6,103 字节，SHA256 `183eebee20eb0a532b0b85104d139cbf2673eb66d95c3cc733ac9ea98362e7e8`
- 改动：完整时长 0.2755 秒（解码 PCM 采样数与原件一致）；增益 -0.50 dB 使真峰值低于 -1.5 dBTP（原真峰值 -1.0 dBTP；短促单音低于响度门限，不套用 -19 LUFS 目标）；转 128 kbps CBR MP3（44.1kHz 单声道）；无裁切或合成。成品 SHA256 `80e7ff48ea1963107f8c9e28db4edca2392f327a523c47f45b47320fbe8a6a60`，实测真峰值 -2.0 dBTP。


### 4.5 `public/assets/music/we-wish-you-a-merry-christmas.mp3`

- 原作品：*We Wish You a Merry Christmas (2020)*（Commons 文件页：https://commons.wikimedia.org/wiki/File:We_Wish_You_a_Merry_Christmas_(2020)_-_Starlifter_and_Roots_in_Blue_-_United_States_Air_Force_Band_of_Mid-America.mp3）
- 原音频链接：https://upload.wikimedia.org/wikipedia/commons/6/65/We_Wish_You_a_Merry_Christmas_%282020%29_-_Starlifter_and_Roots_in_Blue_-_United_States_Air_Force_Band_of_Mid-America.mp3
- 作者/演出：Composition: SSgt Tim Davis and SrA David Duneman, traditional; Mixing and Mastering: SSgt Tim Davis; Performance: United States Air Force Band of Mid-America, Starlifter and Roots in Blue；演出：Starlifter and Roots in Blue, United States Air Force Band of Mid-America；专辑：The Spirit of the Season (2020), track 10；来源 https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/
- 许可：Public domain — PD-USGov-Military-Air Force (Composition, Mixing and Mastering, Performance, Recording; work of the United States Air Force); Commons license tag: Public domain；Commons 许可模板：Composition: PD-USGov-Military-Air Force; Mixing and Mastering: PD-USGov-Military-Air Force; Performance: PD-USGov-Military-Air Force; Recording: PD-USGov-Military-Air Force。Commons file page states the file is provided on the basis of the United States Air Force's representation that it is in the public domain; source https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/.
- 原件：MP3 192 kbps 48 kHz stereo + 640x640 mjpeg cover art，SHA256 `5df67cd23841d3f74b3ac5ba2c54496ed730037890347de2f4a492d5db2016eb`（Commons SHA1 `76284fef58ba4b86f124b9780a7ae5ceb2951fe6`，本地原件 `orig/we_wish_you_a_merry_christmas.mp3`）
- 改动：Full length preserved (decoded 12953088 samples = 134.928 s, delta 0 vs original decode). Linear gain -6.74 dB (pass1 -7.17 dB -> -19.43 LUFS, pass2 +0.43 dB calibration as in old audio4 workflow). MP3 192 kbps 48 kHz stereo -> MP3 128 kbps CBR 48 kHz stereo; embedded cover-art video stream dropped. No cut, loop, synthesis or dynamic processing. 增益说明：two-pass: pass1 -7.17 dB measured -19.43 LUFS; pass2 +0.43 dB calibration to -19.00 LUFS 成品 2,160,012 字节，SHA256 `cb268dcf8b3f4fb0bb3189cfbae5cc18f488f72572ec9ca6c197e9a5649afb0c`，实测 -19.0 LUFS / 真峰值 -7.6 dBTP（削波样本 0）。

### 4.6 `public/assets/music/joy-to-the-world.mp3`

- 原作品：*Joy to the World (2020)*（Commons 文件页：https://commons.wikimedia.org/wiki/File:Joy_to_the_World_(2020)_-_Starlifter_and_Roots_in_Blue_-_United_States_Air_Force_Band_of_Mid-America.mp3）
- 原音频链接：https://upload.wikimedia.org/wikipedia/commons/f/f1/Joy_to_the_World_%282020%29_-_Starlifter_and_Roots_in_Blue_-_United_States_Air_Force_Band_of_Mid-America.mp3
- 作者/演出：Composition: SSgt Tim Davis and SrA David Duneman, George Frideric Handel; Mixing and Mastering: SSgt Tim Davis; Performance: United States Air Force Band of Mid-America, Starlifter and Roots in Blue；演出：Starlifter and Roots in Blue, United States Air Force Band of Mid-America；专辑：The Spirit of the Season (2020), track 4；来源 https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/
- 许可：Public domain — PD-USGov-Military-Air Force (Composition, Mixing and Mastering, Performance, Recording) and PD-old-auto-expired (composition, George Frideric Handel, d. 1759); Commons license tag: Public domain；Commons 许可模板：Composition: PD-USGov-Military-Air Force; PD-old-auto-expired (deathyear=1759); Mixing and Mastering: PD-USGov-Military-Air Force; Performance: PD-USGov-Military-Air Force; Recording: PD-USGov-Military-Air Force。Commons file page states the file is provided on the basis of the United States Air Force's representation that it is in the public domain; source https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/.
- 原件：MP3 192 kbps 48 kHz stereo + 640x640 mjpeg cover art，SHA256 `8ad4564eb0f36d0fae9445bd2e57843d88f014d336a4ee6a8ddbd981a2fcea34`（Commons SHA1 `34c38a014cb321a717f13ee6e320b93942ba7d1c`，本地原件 `orig/joy_to_the_world.mp3`）
- 改动：Full length preserved (decoded 12665088 samples = 131.928 s, delta 0 vs original decode). Linear gain -4.40 dB (pass1 -4.82 dB -> -19.42 LUFS, pass2 +0.42 dB calibration). MP3 192 kbps 48 kHz stereo -> MP3 128 kbps CBR 48 kHz stereo; embedded cover-art video stream dropped. No cut, loop, synthesis or dynamic processing. 增益说明：two-pass: pass1 -4.82 dB measured -19.42 LUFS; pass2 +0.42 dB calibration to -19.00 LUFS 成品 2,111,986 字节，SHA256 `79c47eff1aef86bdbfc47d1013150f9c1342839e3b17de8c0f5dc84676df32b8`，实测 -19.0 LUFS / 真峰值 -5.0 dBTP（削波样本 0）。

### 4.7 `public/assets/music/o-holy-night.mp3`

- 原作品：*O Holy Night (2020)*（Commons 文件页：https://commons.wikimedia.org/wiki/File:O_Holy_Night_(2020)_-_Starlifter_and_Roots_in_Blue_-_United_States_Air_Force_Band_of_Mid-America.mp3）
- 原音频链接：https://upload.wikimedia.org/wikipedia/commons/b/b7/O_Holy_Night_%282020%29_-_Starlifter_and_Roots_in_Blue_-_United_States_Air_Force_Band_of_Mid-America.mp3
- 作者/演出：Composition: SSgt Tim Davis and SrA David Duneman, Adolphe Adam; Mixing and Mastering: SSgt Tim Davis; Performance: United States Air Force Band of Mid-America, Starlifter and Roots in Blue；演出：Starlifter and Roots in Blue, United States Air Force Band of Mid-America；专辑：The Spirit of the Season (2020), track 5；来源 https://www.music.af.mil/Bands/US-Air-Force-Band-of-Mid-America/
- 许可：Public domain — PD-USGov-Military-Air Force (Composition, Mixing and Mastering, Performance, Recording) and PD-old-auto-expired (composition, Adolphe Adam, d. 1856); Commons license tag: Public domain；Commons 许可模板：Composition: PD-USGov-Military-Air Force; PD-old-auto-expired (deathyear=1856); Mixing and Mastering: PD-USGov-Military-Air Force; Performance: PD-USGov-Military-Air Force; Recording: PD-USGov-Military-Air Force。Commons file page states the file is provided on the basis of the United States Air Force's representation that it is in the public domain; source https://www.music.af.mil/Bands/US-Air-Force-Band-of-Mid-America/.
- 原件：MP3 192 kbps 48 kHz stereo + 640x640 mjpeg cover art，SHA256 `40af29a5229f9cef1b0979b7224aba6efc3fea1dc93bd75e1ee2b5ed44a4fc86`（Commons SHA1 `20d6d1e56a613c4fa8f97f9b63ff53e024028f04`，本地原件 `orig/o_holy_night.mp3`）
- 改动：Full length preserved (decoded 15641856 samples = 162.936 s, delta 0 vs original decode). Linear gain -6.15 dB (pass1 -6.59 dB -> -19.44 LUFS, pass2 +0.44 dB calibration). MP3 192 kbps 48 kHz stereo -> MP3 128 kbps CBR 48 kHz stereo; embedded cover-art video stream dropped. No cut, loop, synthesis or dynamic processing. 增益说明：two-pass: pass1 -6.59 dB measured -19.44 LUFS; pass2 +0.44 dB calibration to -19.00 LUFS 成品 2,608,106 字节，SHA256 `929005e18fd88a1dd034b35e0700c0f97baf650181073d65f5aff9bd13e43ada`，实测 -19.0 LUFS / 真峰值 -6.7 dBTP（削波样本 0）。

### 4.8 `public/assets/music/o-tannenbaum.mp3`

- 原作品：*O Tannenbaum (O Christmas Tree)*（Commons 文件页：https://commons.wikimedia.org/wiki/File:O_Tannenbaum_-_Singing_Sergeants_-_United_States_Air_Force_Band.mp3）
- 原音频链接：https://upload.wikimedia.org/wikipedia/commons/3/30/O_Tannenbaum_-_Singing_Sergeants_-_United_States_Air_Force_Band.mp3
- 作者/演出：Composition: traditional, Robert Thurston; Lyrics: Ernst Anschütz; Performance: United States Air Force Band, Singing Sergeants; Recording: United States Air Force Band；演出：Singing Sergeants, United States Air Force Band；专辑：Light One Candle (2004), track 13；来源 https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/
- 许可：Public domain — PD-USGov-Military-Air Force (Composition, Performance, Recording) and PD-old-auto-expired (Composition; Lyrics, Ernst Anschütz, d. 1861); Commons license tag: Public domain；Commons 许可模板：Composition: PD-old-auto-expired; PD-USGov-Military-Air Force; Lyrics: PD-old-auto-expired (deathyear=1861); Performance: PD-USGov-Military-Air Force; Recording: PD-USGov-Military-Air Force。Commons file page states the file is provided on the basis of the United States Air Force's representation that it is in the public domain; source https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/.
- 原件：MP3 320 kbps 44.1 kHz stereo + 1410x1401 mjpeg cover art，SHA256 `af8fdd9bdedae677f7b0a5211e311d234513e9557f28719f2b6c0c3f13c95802`（Commons SHA1 `0dda6e4d23ca892afeb6faa23b06069cc31304d5`，本地原件 `orig/o_tannenbaum.mp3`）
- 改动：Full length preserved (decoded 4384512 samples = 49.711 s, delta 0 vs original decode). Linear gain +7.19 dB (pass1 +6.76 dB -> -19.43 LUFS, pass2 +0.43 dB calibration). MP3 320 kbps 44.1 kHz stereo -> MP3 128 kbps CBR 44.1 kHz stereo; embedded cover-art video stream dropped. No cut, loop, synthesis or dynamic processing. 增益说明：two-pass: pass1 +6.76 dB measured -19.43 LUFS; pass2 +0.43 dB calibration to -19.00 LUFS 成品 796,526 字节，SHA256 `1a71707ff3cb7c0d10f7c4c381139531cbafd38a09044b4a890076eec8033a8f`，实测 -19.0 LUFS / 真峰值 -3.9 dBTP（削波样本 0）。

### 4.9 `public/assets/music/hark-the-herald-angels-sing.mp3`

- 原作品：*Hark the Herald Angels Sing*（Commons 文件页：https://commons.wikimedia.org/wiki/File:Hark_the_Herald_Angels_Sing_-_Singing_Sergeants_-_United_States_Air_Force_Band.mp3）
- 原音频链接：https://upload.wikimedia.org/wikipedia/commons/e/ee/Hark_the_Herald_Angels_Sing_-_Singing_Sergeants_-_United_States_Air_Force_Band.mp3
- 作者/演出：Composition: Felix Mendelssohn, William Hayman Cummings, Robert Thurston; Lyrics: Charles Wesley; Performance: United States Air Force Band, Singing Sergeants and Concert Band; Recording: United States Air Force Band；演出：Singing Sergeants and Concert Band, United States Air Force Band；专辑：Light One Candle (2004), track 8；来源 https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/
- 许可：Public domain — PD-USGov-Military-Air Force (Composition, Performance, Recording) and PD-old-auto-expired (Composition, Felix Mendelssohn / William Hayman Cummings, d. 1915; Lyrics, Charles Wesley, d. 1788); Commons license tag: Public domain；Commons 许可模板：Composition: PD-old-auto-expired (deathyear=1915); PD-USGov-Military-Air Force; Lyrics: PD-old-auto-expired (deathyear=1788); Performance: PD-USGov-Military-Air Force; Recording: PD-USGov-Military-Air Force。Commons file page states the file is provided on the basis of the United States Air Force's representation that it is in the public domain; source https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/.
- 原件：MP3 320 kbps 44.1 kHz stereo + 1410x1401 mjpeg cover art，SHA256 `e43effed10469885fc8edc3a9ef0a259dfa70b70f94734cd68648fb3b8255a66`（Commons SHA1 `e5ceb27404be4df3f84e078f12ff6ec35bdc0926`，本地原件 `orig/hark_the_herald_angels_sing.mp3`）
- 改动：Full length preserved (decoded 10103040 samples = 114.5469 s, delta 0 vs original decode). Linear gain +4.67 dB (pass1 +4.23 dB -> -19.44 LUFS, pass2 +0.44 dB calibration). MP3 320 kbps 44.1 kHz stereo -> MP3 128 kbps CBR 44.1 kHz stereo; embedded cover-art video stream dropped. No cut, loop, synthesis or dynamic processing. 增益说明：two-pass: pass1 +4.23 dB measured -19.44 LUFS; pass2 +0.44 dB calibration to -19.00 LUFS 成品 1,833,929 字节，SHA256 `de2f951bc7f895cf1951a6f925aaa63e6404de470d4417e207cc255aca0f15dd`，实测 -19.0 LUFS / 真峰值 -2.3 dBTP（削波样本 0）。

### 4.10 `public/assets/music/carol-of-the-bells.mp3`

- 原作品：*Carol of the Bells (Ukrainian)*（Commons 文件页：https://commons.wikimedia.org/wiki/File:Carol_of_the_Bells,_Ukrainian_-_Concert_Band_-_United_States_Air_Force_Heritage_of_America_Band.mp3）
- 原音频链接：https://upload.wikimedia.org/wikipedia/commons/c/c6/Carol_of_the_Bells%2C_Ukrainian_-_Concert_Band_-_United_States_Air_Force_Heritage_of_America_Band.mp3
- 作者/演出：Composition: Mykola Leontovych; Arrangement: Aldo Forte; Performance: United States Air Force Heritage of America Band, Concert Band; Recording: United States Air Force；演出：Concert Band, United States Air Force Heritage of America Band；专辑：Holly and Ivy (1993), recorded 1993 at Chrysler Hall, Norfolk, Virginia；来源 https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/
- 许可：Public domain — PD-USGov-Military-Air Force (Arrangement, Performance, Recording) and PD-old-auto-expired (Composition, Mykola Leontovych, d. 1921); Commons license tag: Public domain；Commons 许可模板：Composition: PD-old-auto-expired (deathyear=1921); Arrangement: PD-USGov-Military-Air Force; Performance: PD-USGov-Military-Air Force; Recording: PD-USGov-Military-Air Force。Commons file page states the file is provided on the basis of the United States Air Force's representation that it is in the public domain; source https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/.
- 原件：MP3 128 kbps 44.1 kHz stereo + 340x353 png cover art，SHA256 `16998036cbfc68ea40e1ffda9e922202aa7ee72ef523bc013e59b91ee83257ec`（Commons SHA1 `f1f2d4f1db71174d48dab8a003d91fd87121c60b`，本地原件 `orig/carol_of_the_bells.mp3`）
- 改动：Full length preserved (decoded 12706560 samples = 144.0653 s, delta 0 vs original decode). Linear gain -2.60 dB (pass1 -3.00 dB -> -19.42 LUFS / -1.80 dBTP, pass2 -2.60 dB -> -19.02 LUFS / -1.63 dBTP, peak-capped per old policy). MP3 128 kbps 44.1 kHz stereo -> MP3 128 kbps CBR 44.1 kHz stereo; embedded cover-art video stream dropped. No cut, loop, synthesis or dynamic processing. 增益说明：peak-capped: original measured -16.00 LUFS / true peak +1.34 dBTP (source already peaks above 0 dBFS). Pass1 gain -3.00 dB -> -19.42 LUFS / -1.80 dBTP; pass2 adjusted to -2.60 dB -> -19.02 LUFS / -1.63 dBTP, keeping true peak <= -1.5 dBTP per old-work peak policy. Reaching exactly -19.00 LUFS would need about -2.58 dB and approach/exceed the -1.5 dBTP cap, so gain was capped at -2.60 dB. 成品 2,306,240 字节，SHA256 `cff4732deb2c71172bff5532e6c780c6e741a89a8a0aec13fbccc54c7c971f2a`，实测 -19.0 LUFS / 真峰值 -1.6 dBTP（削波样本 0）。

---

以下为随包第三方 npm 依赖声明（沿用原声明文本）：

# Third-party notices — bundled runtime dependencies

This file lists every third-party npm package whose code was found in the production
bundle (`dist-studio`) by the sourcemap module audit, including transitive dependencies.
The license text below is copied verbatim from each package directory in `node_modules`.
Generated from the lockfile install (`npm ci`); see `CANDIDATE_README.md` for the audit command.

Bundled packages: 11

## @ui-sdk/core@0.1.0-beta.13 — Apache-2.0

Repository: git+https://github.com/vercel-labs/ui.git

License file: LICENSE

````text

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright 2026 Vercel, Inc.

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
````

## @ui-sdk/react@0.1.0-beta.13 — Apache-2.0

Repository: git+https://github.com/vercel-labs/ui.git

License file: LICENSE

````text

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright 2026 Vercel, Inc.

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
````

## canvas-confetti@1.9.4 — ISC

Repository: git+https://github.com/catdad/canvas-confetti.git

License file: LICENSE

````text
ISC License

Copyright (c) 2020, Kiril Vatev

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
````

## dijkstrajs@1.0.3 — MIT

Repository: git://github.com/tcort/dijkstrajs

License file: LICENSE.md

````text
```
Dijkstra path-finding functions. Adapted from the Dijkstar Python project.

Copyright (C) 2008
  Wyatt Baldwin <self@wyattbaldwin.com>
  All rights reserved

Licensed under the MIT license.

  http://www.opensource.org/licenses/mit-license.php

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
````

## lucide-react@1.89.0 — ISC

Repository: https://github.com/lucide-icons/lucide.git

License file: LICENSE

````text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

## lz-string@1.5.0 — MIT

Repository: https://github.com/pieroxy/lz-string.git

License file: LICENSE

````text
MIT License

Copyright (c) 2013 pieroxy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

## qrcode@1.5.4 — MIT

Repository: git://github.com/soldair/node-qrcode.git

License file: license

````text
The MIT License (MIT)

Copyright (c) 2012 Ryan Day

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
````

## react@19.3.1 — MIT

Repository: https://github.com/react/react.git

License file: LICENSE

````text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

## react-dom@19.3.1 — MIT

Repository: https://github.com/react/react.git

License file: LICENSE

````text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

## scheduler@0.28.0 — MIT

Repository: https://github.com/react/react.git

License file: LICENSE

````text
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

## three@0.172.0 — MIT

Repository: https://github.com/mrdoob/three.js

License file: LICENSE

````text
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
````


---

## False / unused declarations

The following declared packages were not found in the production bundle:

- class-variance-authority
- cn
- radix-ui
- @tailwindcss/vite
- @types/canvas-confetti
- @types/qrcode
- @types/react
- @types/react-dom
- @types/three
- @vitejs/plugin-react
- playwright-core
- sculta-3d
- tailwindcss
- typescript
- vite

Packages bundled transitively but not declared directly in package.json:

- dijkstrajs
- scheduler

---

## Vendored upstream source notices (retrieved verbatim from upstream)

These upstream MIT license files were fetched from the listed authoritative sources on the
retrieval timestamps below. They cover the vendored `src/components/liquid-glass/` sources whose
file headers cite the corresponding upstream projects. Each text below is copied verbatim from
the fetched license file; no terms are inferred.

### bilalgursen/liquid-glass — MIT

- Repository/package: https://github.com/bilalgursen/liquid-glass
- License source URL: https://raw.githubusercontent.com/bilalgursen/liquid-glass/main/LICENSE
- Retrieved (UTC): 2026-12-20T05:18:45.046Z
- License file bytes / SHA-256: 1080 / `d2efc5797d974d50e4a7e6270bd6564be163ce3406d58398c5ddbc886e08d669`
- Used for: src/components/liquid-glass headers: "COPY VERBATIM. MIT — https://github.com/bilalgursen/liquid-glass"

````text
MIT License

Copyright (c) 2026 Bilal Abdullah Gürşen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

### Glass HQ liquid-glass 0.0.2 — MIT

- Repository/package: https://github.com/Glass-HQ/liquid-glass
- License source URL: https://raw.githubusercontent.com/Glass-HQ/liquid-glass/main/LICENSE
- Retrieved (UTC): 2026-12-20T05:18:45.258Z
- License file bytes / SHA-256: 1065 / `da42a563faf2439d56b7b14261a96e94dc55bacdc05c8a706966261a5aff9122`
- Used for: src/components/liquid-glass/engine.ts headers cite Glass HQ liquid-glass 0.0.2 (MIT)

````text
MIT License

Copyright (c) 2026 Glass HQ

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

### Glisse (0kzh/glisse) — MIT

- Repository/package: https://github.com/0kzh/glisse
- License source URL: https://raw.githubusercontent.com/0kzh/glisse/main/LICENSE
- Retrieved (UTC): 2026-12-20T05:18:45.463Z
- License file bytes / SHA-256: 1069 / `4fcead1e6b34b82b09d371837c43d1215264e7c433386a5099d909a3bea4c463`
- Used for: src/components/liquid-glass/engine.ts, glass-card.tsx, glass-layer.tsx headers cite Glisse (MIT)

````text
MIT License

Copyright (c) 2026 Kelvin Zhang

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

### Liquid Glass Studio (iyinchao/liquid-glass-studio) — MIT

- Repository/package: https://github.com/iyinchao/liquid-glass-studio
- License source URL: https://raw.githubusercontent.com/iyinchao/liquid-glass-studio/main/LICENSE
- Retrieved (UTC): 2026-12-20T05:18:45.665Z
- License file bytes / SHA-256: 1068 / `fc2398f73fb001de6506ff9258276f41d0cc7642d1f1a41cbbfd791f346a68ef`
- Used for: src/components/liquid-glass/engine.ts headers cite Liquid Glass Studio (MIT)

````text
MIT License

Copyright (c) 2024 Charles Yin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

### Distortion Waves 0.1.0 (JakubAntalik/Libraries.dev) — MIT

- Repository/package: https://github.com/Jakubantalik/Libraries.dev/tree/main/packages/distortion-waves
- License source URL: https://raw.githubusercontent.com/Jakubantalik/Libraries.dev/main/packages/distortion-waves/LICENSE
- Retrieved (UTC): 2026-12-20T05:18:45.870Z
- License file bytes / SHA-256: 1070 / `915a283980628a0ca9e7b423ebafc6f3a0fa1e630ff17d34e59034808d92011c`
- Used for: src/components/liquid-glass/glass-wave-model.ts and glass-wave-renderer.ts (MIT header embedded in source)

````text
MIT License

Copyright (c) 2026 Jakub Antalik

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

### glimm 0.5.0 — MIT

- Repository/package: https://www.npmjs.com/package/glimm
- License source URL: https://unpkg.com/glimm@0.5.0/LICENSE
- Retrieved (UTC): 2026-12-20T05:18:47.619Z
- License file bytes / SHA-256: 1082 / `77857966ba6e2e8d39cbc9f910f3044568d8b4ea52da9c87b03fd9e64f648f55`
- Used for: src/components/liquid-glass/glass-sweep.ts, glass-gather.ts, glass-action-button.tsx headers cite Glimm (glimm.dev, MIT, Noman Ijaz)

````text
MIT License

Copyright (c) 2026 Noman Ijaz - iamnoman.com

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````
