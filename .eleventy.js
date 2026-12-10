const pluginRss = require("@11ty/eleventy-plugin-rss");

module.exports = async function (eleventyConfig) {
  // eleventy-img is ESM-only, so load it with a dynamic import
  const { eleventyImageTransformPlugin } = await import("@11ty/eleventy-img");

  // Copy the css/images/js/data to their respective _site dirs
  // (src/images is copied to _site/images so original URLs, e.g. og:image, keep working)
  eleventyConfig.addPassthroughCopy("css");
  eleventyConfig.addPassthroughCopy("src/images");
  eleventyConfig.addPassthroughCopy("assets");
  eleventyConfig.addPassthroughCopy("js");
  eleventyConfig.addPassthroughCopy("robots.txt");
  // lite-youtube-embed script, from npm (its CSS is bundled into main.css by Sass)
  eleventyConfig.addPassthroughCopy({
    "node_modules/lite-youtube-embed/src/lite-yt-embed.js": "js/lite-yt-embed.js",
  });

  // Shortcode for the current year
  eleventyConfig.addShortcode("year", () => `${new Date().getFullYear()}`);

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
