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
