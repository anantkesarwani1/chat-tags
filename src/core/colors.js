// The six tag colours. Tags get them in turn (not randomly), so two tags
// created one after another never share a colour.
(() => {
  ChatTags.colors = {
    palette: [
      { name: 'yellow', rgb: '234, 179, 8' },
      { name: 'green', rgb: '34, 197, 94' },
      { name: 'blue', rgb: '59, 130, 246' },
      { name: 'pink', rgb: '236, 72, 153' },
      { name: 'purple', rgb: '168, 85, 247' },
      { name: 'orange', rgb: '249, 115, 22' },
    ],

    // Translucent version of a palette colour, for highlights.
    translucent(index, alpha = 0.35) {
      const color = this.palette[index % this.palette.length];
      return `rgba(${color.rgb}, ${alpha})`;
    },
  };
})();
