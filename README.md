# Slot 101

101 Okey + slot makinesi + UNO tarzı sürpriz kartlar. Mobil (dikey ekran) için yapılmış oynanabilir bir prototip. Sen ve 3 bot oynarsınız.

Saf HTML, CSS ve JavaScript ile yapıldı. Derleme adımı ve bağımlılık yoktur.

**Hemen oyna:** https://emirbaki.github.io/slot101/ (telefonda dikey tut)

## Çalıştırma

1. Python 3 kurulu olduğundan emin ol.
2. Proje klasöründe sunucuyu başlat:

   ```powershell
   python serve.py
   ```

3. Tarayıcıda `http://localhost:5173` adresini aç.
4. Telefonda denemek için telefonu aynı Wi-Fi ağına bağla. Sonra `http://<bilgisayarın-IP-adresi>:5173` adresini aç.

`serve.py` önbelleği kapatır. Bu yüzden dosya değişince sayfayı yenilemek yeterli olur.

Statik bir sunucuda da (GitHub Pages, Netlify) ek ayar olmadan çalışır.

## Oyunda neler var

- **101 Okey kuralları:** 101 ile ya da 5 çiftle açma, işleme, masadan okey alma, yerden alınan taşı kullanma zorunluluğu, işlek taş cezası, elden / çiftten / okeyle bitirme çarpanları.
- **Slot:** Her tur 1 bedava çevirme. Üçlüler ve ikililer oyuna etki eder (Soygun, Bonus Okey, Alarm ve başkaları).
- **Sürpriz kartlar:** +2, Pas, Ters, Göz, Takas, Boya, ±1, Tekrar, Kilit.
- **Jeton ekonomisi:** Slot, el açma, işleme ve bitirme jeton verir. Jetonla ek çevirme alınır. El arasında dükkândan kart ve kalıcı tılsım alınır.
- **Atılan taşlar:** Her oyuncunun yığını masanın kendi köşesinde görünür. 📜 düğmesi bütün geçmişi gösterir.
- **Istaka:** 2 sıra x 15 yuva, canlı per sayacı, grup sürükleme, araya taş ekleme.
- **Slot efektleri:** makara bulanıklığı, son makara gerilimi, ekran sarsıntısı, parçacık patlaması.
- **Sohbet ve çay:** hazır mesajlar, bot cevapları, jetonla çay ısmarlama.

Kuralların tam listesi oyun içindeki **?** ekranında ve [DESIGN.md](DESIGN.md) dosyasında.

## Test paneli

Sağ üstteki 🛠 düğmesi şunları yapar:

- Sonraki slot sonucunu seçer.
- Kart, jeton ve bonus okey verir.
- Botları hızlandırır.

## Dosyalar

| Dosya | Görev |
|---|---|
| `js/rules.js` | Kural motoru: taşlar, per doğrulama, en iyi per ve çift bulma. DOM kullanmaz. |
| `js/game.js` | Oyun durumu, tur akışı, slot, kartlar, ekonomi, botlar. |
| `js/ui.js` | Ekran çizimi, animasyonlar, diyaloglar, dükkân. |
| `css/style.css` | Görsel stil. |
| `serve.py` | Önbelleği kapatan yerel sunucu. |
