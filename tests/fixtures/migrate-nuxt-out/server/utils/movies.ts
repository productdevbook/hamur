import { type Movie } from "#shared/types/movie.ts";

const movies: Movie[] = [{ id: 1, title: "Alien" }];

export const listMovies = () => movies;
