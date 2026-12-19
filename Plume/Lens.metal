#include <metal_stdlib>
#include <SwiftUI/SwiftUI_Metal.h>
using namespace metal;

// Bord de la bulle Liquid Glass : ce qui passe près d'une paroi de la bulle est déformé UNIQUEMENT
// sur les côtés (jamais en hauteur), serré vers la paroi, des deux côtés de la paroi.
// Courbe f(u) = u - c·u·(B-u)²/B² (c = 0,9) : monotone, rien n'est dupliqué ni arraché ;
// on échantillonne avec son inverse approché g(u) = u + c·u·(B-u)²/B².
//
// walls : pour chaque bulle, [gauche, droite, haut, bas] dans le repère de la vue ; count = nombre de flottants.
// band  : largeur de la zone déformée de chaque côté de la paroi (pt).
[[ stitchable ]] float2 plumeLens(float2 p, device const float *walls, int count, float band) {
    const float c = 0.9;
    float2 s = p;
    for (int i = 0; i + 3 < count; i += 4) {
        float l = walls[i], r = walls[i + 1], t = walls[i + 2], b = walls[i + 3];
        if (p.y < t || p.y > b) continue;          // seulement à la hauteur de la bulle
        float B = min(band, (r - l) / 3.0);
        if (B < 1.0) continue;
        // paroi gauche
        float d = p.x - l;
        float u = abs(d);
        if (u < B) {
            float g = u + c * u * (B - u) * (B - u) / (B * B);
            s.x = d >= 0 ? l + g : l - g;
            return s;
        }
        // paroi droite
        d = r - p.x;
        u = abs(d);
        if (u < B) {
            float g = u + c * u * (B - u) * (B - u) / (B * B);
            s.x = d >= 0 ? r - g : r + g;
            return s;
        }
    }
    return s;
}
