-- swear words in public text (name, bio, questions, answers) become ####. Chats are left alone.
create or replace function private.mask(t text) returns text
language plpgsql immutable set search_path = '' as $f$
declare
  pat constant text := '\m(?:(?:f+u+c+k+|f+u+c+k+s+|f+u+c+k+e+d+|f+u+c+k+i+n+g+|f+u+c+k+e+r+|m+o+t+h+e+r+f+u+c+k+e+r+|s+h+i+t+|s+h+i+t+t+y+|b+u+l+l+s+h+i+t+|b+i+t+c+h+|b+i+t+c+h+e+s+|a+s+s+h+o+l+e+|b+a+s+t+a+r+d+|c+u+n+t+|d+i+c+k+|d+i+c+k+h+e+a+d+|p+u+s+s+y+|c+o+c+k+|w+h+o+r+e+|s+l+u+t+|f+a+g+g+o+t+|n+i+g+g+e+r+|n+i+g+g+a+|r+e+t+a+r+d+|w+a+n+k+e+r+|t+w+a+t+|k+o+s+o+m+a+k+|k+o+s+o+m+k+|k+o+s+o+m+|k+o+s+o+m+e+k+|k+s+o+m+k+|5+a+w+a+l+|k+h+a+w+a+l+|k+h+w+l+|s+h+a+r+m+o+t+a+|s+h+a+r+m+o+u+t+a+|s+h+a+r+m+o+o+t+a+|s+h+a+r+m+o+t+|m+e+t+n+a+k+|m+e+t+n+a+k+a+|m+t+n+a+k+|m+e+t+n+a+a+k+a+|m+a+n+y+a+k+|m+a+n+y+o+k+a+|3+a+r+s+|3+r+s+|m+3+r+s+|m+o+3+r+s+|z+e+b+y+|z+e+b+i+|z+e+b+a+k+|t+e+e+z+a+k+|t+i+z+a+k+|a+7+a+)|(?:و|يا|ال)?(?:ك+[ً-ْـ]*س+|ك+[ً-ْـ]*س+[ً-ْـ]*م+|ك+[ً-ْـ]*س+[ً-ْـ]*م+[ً-ْـ]*ك+|ك+[ً-ْـ]*س+[ً-ْـ]*م+[ً-ْـ]*ك+[ً-ْـ]*م+|ك+[ً-ْـ]*س+[ً-ْـ]*خ+[ً-ْـ]*ت+[ً-ْـ]*ك+|خ+[ً-ْـ]*و+[ً-ْـ]*ل+|خ+[ً-ْـ]*و+[ً-ْـ]*ل+[ً-ْـ]*ا+[ً-ْـ]*ت+|ش+[ً-ْـ]*ر+[ً-ْـ]*م+[ً-ْـ]*و+[ً-ْـ]*ط+|ش+[ً-ْـ]*ر+[ً-ْـ]*م+[ً-ْـ]*و+[ً-ْـ]*ط+[ً-ْـ]*ة+|ش+[ً-ْـ]*ر+[ً-ْـ]*م+[ً-ْـ]*و+[ً-ْـ]*ط+[ً-ْـ]*ه+|ش+[ً-ْـ]*ر+[ً-ْـ]*ا+[ً-ْـ]*م+[ً-ْـ]*ي+[ً-ْـ]*ط+|م+[ً-ْـ]*ت+[ً-ْـ]*ن+[ً-ْـ]*ا+[ً-ْـ]*ك+|م+[ً-ْـ]*ت+[ً-ْـ]*ن+[ً-ْـ]*ا+[ً-ْـ]*ك+[ً-ْـ]*ة+|م+[ً-ْـ]*ت+[ً-ْـ]*ن+[ً-ْـ]*ا+[ً-ْـ]*ك+[ً-ْـ]*ه+|م+[ً-ْـ]*ن+[ً-ْـ]*ي+[ً-ْـ]*و+[ً-ْـ]*ك+|م+[ً-ْـ]*ن+[ً-ْـ]*ي+[ً-ْـ]*و+[ً-ْـ]*ك+[ً-ْـ]*ة+|م+[ً-ْـ]*ن+[ً-ْـ]*ي+[ً-ْـ]*و+[ً-ْـ]*ك+[ً-ْـ]*ه+|ن+[ً-ْـ]*ي+[ً-ْـ]*ك+|ي+[ً-ْـ]*ن+[ً-ْـ]*ي+[ً-ْـ]*ك+|ا+[ً-ْـ]*ن+[ً-ْـ]*ي+[ً-ْـ]*ك+|ع+[ً-ْـ]*ر+[ً-ْـ]*ص+|م+[ً-ْـ]*ع+[ً-ْـ]*ر+[ً-ْـ]*ص+|ز+[ً-ْـ]*ب+[ً-ْـ]*ي+|ز+[ً-ْـ]*ب+[ً-ْـ]*ك+|ز+[ً-ْـ]*ب+[ً-ْـ]*ر+|ط+[ً-ْـ]*ي+[ً-ْـ]*ز+|ط+[ً-ْـ]*ي+[ً-ْـ]*ز+[ً-ْـ]*ك+|ق+[ً-ْـ]*ح+[ً-ْـ]*ب+[ً-ْـ]*ة+|ق+[ً-ْـ]*ح+[ً-ْـ]*ب+[ً-ْـ]*ه+|ا+[ً-ْـ]*ح+[ً-ْـ]*ا+))\M';
  at int; n int;
begin
  loop
    at := regexp_instr(t, pat, 1, 1, 0, 'i');
    exit when at is null or at = 0;
    n := length(regexp_substr(t, pat, 1, 1, 'i'));
    t := overlay(t placing repeat('#', n) from at for n);
  end loop;
  return t;
end $f$;

create or replace function private.mask_profile() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  new.name := private.mask(new.name);
  new.bio := private.mask(new.bio);
  return new;
end $f$;

create or replace function private.mask_prompt() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  new.question := private.mask(new.question);
  new.answer := private.mask(new.answer);
  return new;
end $f$;

drop trigger if exists mask_words on public.profiles;
create trigger mask_words before insert or update of name, bio on public.profiles for each row execute function private.mask_profile();
drop trigger if exists mask_words on public.prompts;
create trigger mask_words before insert or update on public.prompts for each row execute function private.mask_prompt();
update public.profiles set name = name, bio = bio;
update public.prompts set question = question;
