#include <metal_stdlib>
#include <SwiftUI/SwiftUI_Metal.h>
using namespace metal;

// Sous-bulle de la bulle Liquid Glass : une lentille de la même forme que la bulle, sans couleur ni contour
// (on ne la voit donc pas) ; seul son effet se voit. Le centre reste net ; près du bord, icônes et lettres
// sont étirées vers la paroi, tout autour de la bulle, avec une fine frange de couleur (comme la barre d'Apple).
//
// b     : pour chaque bulle, [x, y, largeur, hauteur, force 0…1] dans le repère de la vue ; count = nombre de flottants.
// Hors des bulles : rien n'est changé (la vue est ensuite découpée à la forme de la bulle).
[[ stitchable ]] half4 plumeBubble(float2 p, SwiftUI::Layer layer, device const float *b, int count) {
    for (int i = 0; i + 4 < count; i += 5) {
        float2 half_ = float2(b[i + 2], b[i + 3]) * 0.5;
        float k = b[i + 4];
        if (k < 0.01 || half_.x < 4 || half_.y < 4) continue;
        float2 q = p - (float2(b[i], b[i + 1]) + half_);
        float r = min(half_.x, half_.y);
        // distance au bord de la pilule (négative dedans) et direction vers ce bord
        float2 e = abs(q) - (half_ - r);
        float2 o = max(e, 0.0);
        float len = length(o);
        float d = len + min(max(e.x, e.y), 0.0) - r;
        if (d >= 0) continue;
        float2 n = len > 1e-3 ? o / len : (e.x > e.y ? float2(1, 0) : float2(0, 1));
        n *= float2(q.x < 0 ? -1 : 1, q.y < 0 ? -1 : 1);
        // force : nulle au centre, de plus en plus vive vers la paroi (profil d'un bord de verre arrondi)
        float band = min(14.0, half_.y * 0.4);
        float t = clamp(1.0 + d / band, 0.0, 1.0);
        if (t <= 0) return layer.sample(p);
        // vers le haut, l'effet s'efface : sinon la couleur d'une icône coule jusqu'au bord supérieur de la bulle
        float top = 1.0 - 0.9 * clamp(-n.y * 1.5, 0.0, 1.0);
        float s = band * 1.15 * k * top * (1.0 - sqrt(max(0.0, 1.0 - t * t)));
        half4 cr = layer.sample(p - n * s * 1.14);
        half4 cg = layer.sample(p - n * s);
        half4 cb = layer.sample(p - n * s * 0.86);
        return half4(cr.r, cg.g, cb.b, (cr.a + cg.a + cb.a) / 3.0h);
    }
    return layer.sample(p);
}
