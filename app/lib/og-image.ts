import { readFileSync } from "node:fs";

import { type FontLoader, Renderer } from "@takumi-rs/core";
import { fromJsx } from "@takumi-rs/helpers/jsx";
import { type FontFaceRule, transform } from "lightningcss";
import type { ReactElement } from "react";

import mainCss from "@primer/react-brand/lib/css/main.css?raw";

/**
 * スタイルシートの @font-face を Takumi に登録するフォントに変換する。
 */
function fontLoaders(specifier: string): FontLoader[] {
  const cssUrl = import.meta.resolve(specifier);
  const fontFaceRules: FontFaceRule[] = [];
  transform({
    filename: specifier,
    code: readFileSync(new URL(cssUrl)),
    visitor: {
      Rule: {
        "font-face"({ value }) {
          fontFaceRules.push(value);
        },
      },
    },
  });

  return fontFaceRules.flatMap(({ properties }, index) => {
    const family = properties.findLast((property) => property.type === "font-family");
    const source = properties
      .findLast((property) => property.type === "source")
      ?.value.find((source) => source.type === "url");
    const ranges = properties
      .findLast((property) => property.type === "unicode-range")
      ?.value.map(({ start, end }): [number, number] => [start, end]);

    if (!family || !source) {
      return [];
    }

    const data = () => readFileSync(new URL(source.value.url.url, cssUrl));

    return [
      ranges
        ? {
            name: `${family.value} ${index}`,
            ranges,
            data,
          }
        : { name: family.value, data },
    ];
  });
}

const fonts: FontLoader[] = [
  ...fontLoaders("@primer/react-brand/fonts/fonts.css"),
  ...fontLoaders("@fontsource-variable/noto-sans-jp/wght.css"),
];

const renderer = new Renderer();

/**
 * React 要素を OG 画像としてレンダリングする。
 * @returns 幅 1,200 ピクセル、高さ 630 ピクセルの PNG 画像
 */
export async function renderOgImage(element: ReactElement): Promise<Uint8Array<ArrayBuffer>> {
  const { node } = await fromJsx(element);

  return renderer.render(node, {
    width: 1200,
    height: 630,
    devicePixelRatio: 1.5,
    format: "png",
    css: [mainCss, ':root { font-feature-settings: "liga" 0 }'],
    fonts,
  });
}
