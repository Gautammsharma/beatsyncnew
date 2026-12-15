export const musicLibrary = [
  "DROELOE x San Holo - Lines of the Broken (ft. CUT).mp3",
  "INZO x ILLUSIO - Just A Mirage.mp3",
  "Jacob Tillberg - Feel You.mp3",
  "STVCKS - Don't Be Scared.mp3",
  "Tom Reev, Assix & Jason Gewalt - Where It Hurts.mp3",
  "joyful - chess (slowed).mp3",
  "trndsttr.mp3",
].map((file) => ({ title: file.slice(0, -4), url: "/" + encodeURIComponent(file) }));

export const findLibraryTrack = (url: string) => musicLibrary.find((track) => track.url === url);
