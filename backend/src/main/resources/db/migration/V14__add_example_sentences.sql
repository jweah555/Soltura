-- What is read aloud for "arrive" with "llegar · They arrived at school.": the sentence. Null if the back has none.
-- The same cards as fromExample in blanks.ts.
CREATE FUNCTION example_sentence(back TEXT) RETURNS TEXT
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    RETURN CASE
        WHEN back LIKE '% · %' AND split_part(back, ' · ', 3) = '' AND back ~ '[.!?…]["”»)\s]*$'
            THEN spoken_text(split_part(back, ' · ', 2))
    END;

-- Finds the cards a recording of a sentence belongs to.
CREATE INDEX cards_example_sentence_idx ON cards (md5(example_sentence(back)))
    WHERE example_sentence(back) IS NOT NULL;
