import PlaylistCard from '../../components/channel/PlaylistCard'
import { useEffect, useState} from 'react'
import { useToastContext } from '../../context/ToastContext'
import { getChannelPlaylist } from '../../api/playlist.api'
import VideoCardSkeleton from '../../components/video/VideoCardSkeleton'
import { useParams } from "react-router-dom";

const Playlist = () => {
    const [allPlaylists, setAllPlaylists] = useState<any[]>([])
    const toast = useToastContext()
    const [isLoading, setIsLoading] = useState(true)
    const { username: rawUsername } = useParams();           // "@sciencetime24"
    const username = rawUsername?.replace(/^@/, "") || '';

     useEffect(() => {
        const fetchPlaylists = async () => {
            setIsLoading(true)
            try {
                const res = await getChannelPlaylist(username)
                setAllPlaylists(res.data.playlists)
            } catch (error) {
                console.log('Failed to fetch playlists', error);
                toast.error('Failed to fetch playlists')
            } finally {
              setIsLoading(false)
            }
        }
        fetchPlaylists()
    }, [])

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 min-w-[80vw] pb-10">
        {isLoading
            ? (
                Array.from({ length: 9 }).map((_, i) => (
                <VideoCardSkeleton key={i} />
            ))
            ) :( <>{allPlaylists && allPlaylists.map((playlist) => (
                <PlaylistCard 
                    key={playlist.id}
                    thumbnail={playlist.thumbnail}
                    videosCount={playlist.videosCount}
                    createdAt={playlist.createdAt}
                    title={playlist.name}
                    isPrivate={playlist?.isPrivate}
                    fullname={playlist?.fullname}
                    username={playlist?.username}
                    playlistId={playlist.id}
                />
        ))}</>)}
    </div>
  )
}

export default Playlist