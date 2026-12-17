import { Composition, Folder, Still } from "remotion";
import { Post, POST_ARTS, SIZES, type PostProps } from "./post";
import { Reel, REEL, type ReelProps } from "./reel";

const LIGHT = { theme: "light" } satisfies ReelProps;

export function Root() {
  return (
    <>
      <Folder name="Reels">
        <Composition
          id="Reel"
          component={Reel}
          width={REEL.width}
          height={REEL.height}
          fps={REEL.fps}
          durationInFrames={REEL.frames}
          defaultProps={LIGHT}
        />
      </Folder>
      {POST_ARTS.map((art) => (
        <Folder key={art} name={art}>
          {Object.entries(SIZES).map(([size, box]) => (
            <Still
              key={size}
              id={`${art}-${size}`}
              component={Post}
              {...box}
              defaultProps={{ ...LIGHT, art } satisfies PostProps}
            />
          ))}
        </Folder>
      ))}
    </>
  );
}
