# Slot 101 — Prototip notu

101 Okey + slot + UNO tarzı sürpriz kartlar. Mobil (dikey) öncelikli, saf HTML/CSS/JS.

## Çalıştırma

```powershell
python serve.py
```

Sonra tarayıcıda `http://localhost:5173` adresini aç. Telefonda test için aynı ağdan bilgisayarın IP adresini kullan.

## Dosyalar

| Dosya | Görev |
|---|---|
| `js/rules.js` | Saf kural motoru: taşlar, okey, per doğrulama, en iyi per bölümleme (DFS). DOM yok, motora port edilir. |
| `js/game.js` | Durum, tur akışı, slot sonuçları, sürpriz kartlar, bot yapay zekâsı, insan aksiyonları. |
| `js/ui.js` | Render, slot animasyonu, banner, diyaloglar, test paneli. |
| `css/style.css` | Balatro tarzı dönen arka plan + şeker görünümlü 3B taşlar. |

## Kurallar (prototipteki hâli)

- 4 oyuncu, 106 taş, 21/22 dağıtım, ortada 20 taş kalır.
- Açılış: perlerin toplamı en az 101 ya da en az 5 çift. Çift = iki aynı taş ya da taş + okey.
- Çiftten açan sadece çift koyar. Masada çiftten açan biri varsa, perden açan da çift koyabilir. Çiftlere taş işlenmez.
- Elini açan oyuncu, açtığı tur dahil, masadaki her pere taş işleyebilir.
- Okey alma: masadaki perde okeyin yerini tutan gerçek taşı koyarsın (ör. 10 ★ 12 perine 11), okey eline geçer. Okeyi kaptıran per sahibi +101 ceza yer.
- Yerden alınan taş o tur kullanılmalı (açmadıysan o tur açmalısın). Kullanılmazsa +101 ceza. Aynı taş geri atılamaz.
- İşlek taş atma: +101 ceza.
- El sonu: bitiren −101 (elden bitirirse −202), açamayan +202, açan elinde kalanların toplamını yazar. Çiftten açanın eli 2 kat. Elde kalan okey 25 puan.
- Rakiplerin puanı 2 kat olur: çiftten bitirme, elden bitirme, okey atarak bitirme. Her biri ayrı çarpan verir.

## Istaka

- Her zaman 2 sıra. Normalde 15 sütun. Taşlar sığmazsa sütun sayısı artar ve taşlar küçülür. Boş yuva grupları ayırır.
- Masaya işlenebilir taşlarda yeşil +, masadaki okeyi alabilen taşta sarı ★ işareti çıkar. El açılmadıysa işaret soluk görünür. Alınabilir okeyin üstünde "AL" yazar.
- Her bitişik grup canlı olarak kontrol edilir. Geçerli perin altında puanı, çiftin altında "çift" yazar.
- Sol üst köşedeki sayaç ıstakadaki perlerin toplamını (ör. Per 87/101) ve çift sayısını gösterir.
- "Aç" düğmesi ıstakadaki geçerli grupları yere açar. Ayrı bir hazırlama adımı yok.
- "Seri Diz" renk ve ardışık sayıya göre, "Çift Diz" çiftlere göre dizer. "Öner" en yüksek puanlı perleri bulup dizer.
- Sürükle-bırak: iki taşın arasına bırakılan taş araya girer, yandaki taşlar boş yuvaya doğru kayar. Taşın sağ yarısına bırakmak = sonrasına ekle.
- Sürüklerken yeni diziliş canlı görünür. Taşın gideceği yer kesik çizgili gösterilir.
- Perin altındaki rozet sürüklenirse bütün per taşınır. Taşa iki kez dokunmak bütün grubu seçer.
- Taşı masadaki pere sürüklemek = işlemek. Taşı kendi köşene sürüklemek = atmak.
- Taşlar yer değiştirirken kayarak hareket eder (FLIP animasyonu).

## Atılan taş köşeleri

- Her oyuncu taşını sağındaki köşeye atar. Köşelerde herkesin yığını görünür.
- Sadece en son atılan taş alınabilir. O yığında "AL" etiketi çıkar.
- Bir yığına dokununca o oyuncunun bütün atışları görünür.

## Sohbet ve çay

- 💬 düğmesi masa sohbetini açar: hazır mesajlar ve serbest yazı.
- Botlar olaylara tepki verir (el açma, soygun, jackpot, bitirme) ve mesajlara cevap verir.
- Çay ısmarlama: 1 kişiye 10, masaya 30 jeton. Çay alan +3 jeton kazanır. Oyuncunun yanında ince belli çay bardağı görünür.

## Slot

Her tur 1 bedava çevirme. 6 sembol, ağırlıklar `game.js` içindeki `SYMS` dizisinde. Üçlüler büyük etki, ikililer küçük etki verir. Tam liste oyun içindeki "?" ekranında.

## Jeton ekonomisi

Bütün sayılar `game.js` içindeki `ECON` ve `CHARMS` nesnelerinde.

- Başlangıç: 100 jeton. Jeton, kart ve tılsımlar eller arasında kalır.
- Kazanç: slot ikilisi +5, üçlüsü +30, el açma +25, işlenen her taş +3, okey alma +10, el bitirme +100, her el sonu +10.
- Harcama: bedava hak bitince 1 çevirme 15 jeton (turda en çok 2). Dükkânda kart 25 jeton, tılsım 40–90 jeton.
- Tılsımlar (en çok 3, kalıcı): Yonca (şans), Kumbara (tur başı +4), Çift Çark (+1 bedava çevirme), Kalkan (elde 1 saldırıyı engeller), Mıknatıs (çalmada +1 taş).
- Botlar el başında dükkândan rastgele alır ve bazen ek çevirme alır.
- Bilinen denge sorunu: botlar az harcar, jetonları hızlı birikir.

## Atılan taşlar

- Her oyuncunun son attığı taş kendi panelinde görünür. Yanında attığı taş sayısı ve taşı yerden alan oyuncu yazar.
- Panele ya da 📜 düğmesine dokununca o elde atılan bütün taşlar sırayla görünür.

## Ayar düğmeleri (dengeleme)

- `SYMS` ağırlıkları: üçlü gelme sıklığı (şimdi her çevirmede yaklaşık %3).
- `MAX_CARDS` (4), açma barajı (101), kiraz indirimi (−20, en az 61).
- Ortadan taş çektiren etkiler (+2, Alarm, Lanet) desteyi hızlı bitirir. Eller kısa kalırsa bu etkileri azalt.

## Sonraki adımlar için öneriler

1. Ekonomiyi dengele (bot harcaması, tılsım fiyatları).
2. Online için: `rules.js` + `game.js` mantığını sunucuya taşı (otoriter sunucu), istemci sadece render yapsın.
3. Motor seçimi: Unity, Godot ya da web (Phaser/PixiJS + Capacitor).
