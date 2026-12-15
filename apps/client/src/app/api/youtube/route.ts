import YTMusic from "ytmusic-api";
import type { SongDetailed } from "ytmusic-api";

let connection: Promise<YTMusic> | undefined;
function catalog() {
  if (!connection) {
    const music = new YTMusic();
    connection = music
      .initialize()
      .then(() => music)
      .catch((error) => {
        connection = undefined;
        throw error;
      });
  }
  return connection;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") || "").trim();
  const seed = params.get("seed");
  if (!query || query.length > 160 || (seed && !/^[\w-]{11}$/.test(seed))) {
    return Response.json({ error: "Invalid search" }, { status: 400 });
  }
  try {
    const music = await catalog();
    const [songs, playlists] = await Promise.all([
      seed ? music.getUpNexts(seed).catch(() => [] as SongDetailed[]) : music.searchSongs(query),
      music.searchPlaylists(query).catch(() => []),
    ]);
    const matches = seed && !songs.some((s) => s.videoId !== seed) ? await music.searchSongs(query) : songs;
    return Response.json(
      {
        songs: matches
          .filter((s) => s.videoId !== seed)
          .slice(0, 10)
          .map((s) => ({ id: s.videoId, title: s.name, artist: s.artist.name })),
        playlists: playlists.slice(0, 5).map((p) => ({ id: p.playlistId, title: p.name, artist: p.artist.name })),
      },
      { headers: { "Cache-Control": "public, s-maxage=1800" } }
    );
  } catch {
    return Response.json({ error: "YouTube Music is unavailable. Try again shortly." }, { status: 502 });
  }
}
