import "./christmas-offers.css";

const GROUPS = [
  { t: "💅 الأظافر", items: [
    ["فيك نيلز", "", "150"], ["فيك نيلز بالديزاين", "", "200"],
    ["سوفت جيل إيد", "", "200"], ["سوفت جيل رجل", "", "150"],
    ["هارد جيل إيد", "", "230"], ["باديكير اسبيشيال", "بالكاليس ريموفر", "100"],
  ]},
  { t: "🕯️ الشمع والواكس", items: [
    ["شمع ساخن", "", "40"], ["شمع بارد", "", "50"], ["واكس ساخن", "", "50"],
    ["شمع إيد كاملة", "", "80"], ["فتلة", "", "50"],
  ]},
  { t: "✨ البشرة والرموش", items: [
    ["ديرما بلانينج", "", "60"], ["رموش", "", "80"],
    ["تنظيف البشرة عميق", "", "100 و150"],
  ]},
  { t: "💇‍♀️ الشعر", items: [["مكواة الشعر", "بالويڤي", "من 100 لـ 150"]] },
];

const FLAKES = Array.from({ length: 22 }, (_, i) => ({
  l: (i * 37) % 100, s: 10 + ((i * 7) % 14),
  d: 7 + ((i * 5) % 9), a: -((i * 3) % 12), x: ((i * 23) % 80) - 40,
  c: ["❄", "❅", "❆"][i % 3],
}));

export default function ChristmasOffers() {
  return (
    <section className="xmas" aria-label="عروض الكريسماس">
      <div className="xmas-snow" aria-hidden="true">
        {FLAKES.map((f, i) => (
          <span key={i} style={{ left: f.l + "%", fontSize: f.s, animationDuration: f.d + "s", animationDelay: f.a + "s", ["--dx" as string]: f.x + "px" }}>{f.c}</span>
        ))}
      </div>
      <div className="xmas-lights" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/></div>
      <h2>🎄 عروض الكريسماس 🎄</h2>
      <p className="xmas-sub">أسعار خاصة بمناسبة الأعياد</p>
      <b className="xmas-dead">🎁 شغل الأظافر لحد 4 / 1</b>
      {GROUPS.map((g) => (
        <div className="xmas-grp" key={g.t}>
          <h3>{g.t}</h3>
          <ul>
            {g.items.map(([n, sub, p]) => (
              <li key={n}>
                <div>{n}{sub && <small>{sub}</small>}</div>
                <span className="d" />
                <span className="p">{p} ج</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="xmas-note">ملحوظة: شغل الأظافر آخره 4 / 1</p>
    </section>
  );
}
