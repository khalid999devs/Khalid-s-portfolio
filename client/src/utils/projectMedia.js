import { pictureProps } from './pictures';

// A project's card image: the first thumbnail, or the banner when it has none.
// width and height are present when the API sent them, and reserve the image's
// space before it loads.
// `sizes` says how wide it is shown.
export const projectCover = (project, sizes) => {
  const thumbnail = project?.thumbnailContents?.length
    ? project.thumbnailContents[0]
    : null;
  const size = thumbnail || project?.bannerImgSize || {};

  return {
    ...pictureProps(thumbnail ? thumbnail.url : project?.bannerImg, sizes),
    width: size.width,
    height: size.height,
  };
};
