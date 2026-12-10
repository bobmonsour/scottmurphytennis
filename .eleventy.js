const pluginRss = require("@11ty/eleventy-plugin-rss");

module.exports = async function (eleventyConfig) {
  // eleventy-img is ESM-only, so load it with a dynamic import
  const { eleventyImageTransformPlugin } = await import("@11ty/eleventy-img");

  // Copy the css/images/js/data to their respective _site dirs
  // (src/images is copied to _site/images so original URLs, e.g. og:image, keep working)
  eleventyConfig.addPassthroughCopy("css");
  eleventyConfig.addPassthroughCopy("src/images");
  eleventyConfig.addPassthroughCopy("src/video");
  eleventyConfig.addPassthroughCopy("assets");
  eleventyConfig.addPassthroughCopy("js");
  eleventyConfig.addPassthroughCopy("robots.txt");
  // lite-youtube-embed script, from npm (its CSS is bundled into main.css by Sass)
  eleventyConfig.addPassthroughCopy({
    "node_modules/lite-youtube-embed/src/lite-yt-embed.js": "js/lite-yt-embed.js",
  });
  // Self-hosted Jost font, from npm (declared in sass/2-base/_fonts.scss)
  eleventyConfig.addPassthroughCopy({
    "node_modules/@fontsource-variable/jost/files/jost-latin-wght-normal.woff2":
      "fonts/jost-latin-wght-normal.woff2",
  });

  // Shortcode for the current year
  eleventyConfig.addShortcode("year", () => `${new Date().getFullYear()}`);

  // Inline SVG icons (paths from Ionicons 4.2.2), replacing the Ionicons web font.
  // Usage: {% icon "md-close" %} or {% icon "md-menu", "extra classes" %}
  // Styled by .ion in sass/2-base/_icons.scss.
  const iconPaths = {
    "md-close":
      "M405 136.798L375.202 107 256 226.202 136.798 107 107 136.798 226.202 256 107 375.202 136.798 405 256 285.798 375.202 405 405 375.202 285.798 256z",
    "md-menu":
      "M64 384h384v-42.666H64V384zm0-106.666h384v-42.667H64v42.667zM64 128v42.665h384V128H64z",
    "ios-arrow-up":
      "M256 217.9L383 345c9.4 9.4 24.6 9.4 33.9 0 9.4-9.4 9.3-24.6 0-34L273 167c-9.1-9.1-23.7-9.3-33.1-.7L95 310.9c-4.7 4.7-7 10.9-7 17s2.3 12.3 7 17c9.4 9.4 24.6 9.4 33.9 0l127.1-127z",
    "logo-twitter":
      "M492 109.5c-17.4 7.7-36 12.9-55.6 15.3 20-12 35.4-31 42.6-53.6-18.7 11.1-39.4 19.2-61.5 23.5C399.8 75.8 374.6 64 346.8 64c-53.5 0-96.8 43.4-96.8 96.9 0 7.6.8 15 2.5 22.1-80.5-4-151.9-42.6-199.6-101.3-8.3 14.3-13.1 31-13.1 48.7 0 33.6 17.2 63.3 43.2 80.7-16-.4-31-4.8-44-12.1v1.2c0 47 33.4 86.1 77.7 95-8.1 2.2-16.7 3.4-25.5 3.4-6.2 0-12.3-.6-18.2-1.8 12.3 38.5 48.1 66.5 90.5 67.3-33.1 26-74.9 41.5-120.3 41.5-7.8 0-15.5-.5-23.1-1.4C62.8 432 113.7 448 168.3 448 346.6 448 444 300.3 444 172.2c0-4.2-.1-8.4-.3-12.5C462.6 146 479 129 492 109.5z",
    "logo-facebook":
      "M426.8 64H85.2C73.5 64 64 73.5 64 85.2v341.6c0 11.7 9.5 21.2 21.2 21.2H256V296h-45.9v-56H256v-41.4c0-49.6 34.4-76.6 78.7-76.6 21.2 0 44 1.6 49.3 2.3v51.8h-35.3c-24.1 0-28.7 11.4-28.7 28.2V240h57.4l-7.5 56H320v152h106.8c11.7 0 21.2-9.5 21.2-21.2V85.2c0-11.7-9.5-21.2-21.2-21.2z",
  };
  eleventyConfig.addShortcode("icon", (name, extraClass = "") => {
    if (!iconPaths[name]) throw new Error(`Unknown icon "${name}"`);
    const cls = `${extraClass ? extraClass + " " : ""}ion ion-${name}`;
    return `<svg class="${cls}" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><path d="${iconPaths[name]}"/></svg>`;
  });

  // Optimize every <img> in the HTML output: resized AVIF/WebP/JPEG in a <picture>,
  // with width/height set. Widths larger than the original image are skipped.
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    formats: ["avif", "webp", "jpeg"],
    widths: [400, 800, 1200, 1600],
    htmlOptions: {
      imgAttributes: {
        loading: "lazy",
        decoding: "async",
      },
    },
  });

  // Markdown images written as ![alt](/images/x.jpg#wide) get class="wide"
  // instead of the #wide fragment, since the image transform rewrites src.
  eleventyConfig.amendLibrary("md", (mdLib) => {
    const defaultImage = mdLib.renderer.rules.image;
    mdLib.renderer.rules.image = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      const src = token.attrGet("src");
      if (src && src.endsWith("#wide")) {
        token.attrSet("src", src.slice(0, -"#wide".length));
        token.attrJoin("class", "wide");
      }
      return defaultImage(tokens, idx, options, env, self);
    };
  });

  // Replace YouTube iframes with lite-youtube-embed (https://github.com/paulirish/lite-youtube-embed):
  // a thumbnail + play link that loads the real player only when clicked, so
  // YouTube's scripts and cookies stay off the page until then. Content keeps
  // using normal <iframe> embeds. Iframes marked data-no-facade (the home page
  // hero video, which must autoplay) are left alone. The lite-yt-embed script
  // is added (deferred) only to pages that have a video.
  const youtubeIframe =
    /<iframe\b[^>]*\bsrc="https:\/\/www\.youtube-nocookie\.com\/embed\/([\w-]+)(?:\?([^"]*))?"[^>]*>\s*<\/iframe>/g;
  const attr = (tag, name) => (tag.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  eleventyConfig.addTransform("lite-youtube", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    let found = false;
    content = content.replace(youtubeIframe, (tag, id, query = "") => {
      if (/\bdata-no-facade\b/.test(tag)) return tag;
      found = true;
      // lite-youtube adds autoplay=1 itself
      const params = query
        .split("&")
        .filter((p) => p && p !== "autoplay=1")
        .join("&amp;");
      const title = attr(tag, "title");
      const label = title && title !== "YouTube video player" ? `Play Video: ${title}` : "Play Video";
      return (
        `<lite-youtube videoid="${id}"${params ? ` params="${params}"` : ""}` +
        ` style="background-image: url('https://i.ytimg.com/vi/${id}/hqdefault.jpg');">` +
        `<a href="https://www.youtube.com/watch?v=${id}" class="lyt-playbtn" title="Play Video">` +
        `<span class="lyt-visually-hidden">${label}</span></a>` +
        `</lite-youtube>`
      );
    });
    if (found) {
      content = content.replace("</head>", `<script src="/js/lite-yt-embed.js" defer></script>\n</head>`);
    }
    return content;
  });

  eleventyConfig.addPlugin(pluginRss);
  eleventyConfig.addLiquidFilter("dateToRfc3339", pluginRss.dateToRfc3339);

  eleventyConfig.addFilter("debugger", (...args) => {
    console.log(...args);
    debugger;
  });

  return {
    markdownTemplateEngine: "njk",
    dataTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      layouts: "_layouts",
      data: "_data",
    },
  };
};
